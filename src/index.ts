import { Env, FEATURE_KEYS, SCREEN_KEYS, SUBSCRIPTION_PLANS, DEFAULT_TRIAL_DAYS, validateProductionConfig } from './config';
import {
  resolveAppConfig,
  updateAppConfig,
} from './subscription/app-config';
import {
  deleteAnnouncement,
  enqueueAnnouncementPush,
  getAnnouncementQueueStatus,
  listAnnouncements,
  listActiveAnnouncementsForInstitute,
  previewAnnouncementAudience,
  processAnnouncementPushBatch,
  processDueAnnouncements,
  saveAnnouncement,
  resolveMatchedInstitutesPaginated,
  resolveInstituteFcmTokens,
  AnnouncementTargetTypeValues,
  PUSH_BATCH_SIZE,
} from './subscription/announcements';
import {
  CANONICAL_FEATURES,
  isKnownFeatureId,
  resolveEffectiveEntitlements,
  updateGlobalFeatureOverrides,
} from './subscription/feature-registry';
import {
  createDynamicPlan,
  deleteOrArchiveDynamicPlan,
  normalizePlanDef,
  sanitizePlanPayload,
  setDynamicPlanStatus,
  updateDynamicPlan,
} from './subscription/plans';
import { FirestoreClient } from './firebase/firestore';
import { SubscriptionService } from './subscription/subscription-service';
import { TrialService } from './subscription/trial-service';
import { BackupQuotaService } from './subscription/backup-quota-service';
import {
  PaymentService,
  timingSafeEqualBytes,
  timingSafeEqualStrings,
  hexToBytes,
  verifySignatureConstantTime,
} from './subscription/payment-service';
import { signLicensePayload, verifySignedLicenseEnvelope } from './subscription/license-signer';
import { createRateLimiter, rateLimitKeys } from './utils/rate-limiter';
import { withAdminIdempotency } from './routes/admin-routes';
import { ExpiryService } from './subscription/expiry-service';
import { AdminService } from './admin/admin-service';
import { AnalyticsService } from './admin/analytics-service';
import { handleCors, resolveCorsOrigin, errorResponse } from './utils/response';
import { AppError } from './utils/errors';
import { handleHealth, handlePlans, handleFeatures, handlePublicAppConfig } from './routes/public-routes';
import {
  handleSendOtp,
  handleVerifyOtp,
  handleLoginNotify,
} from './routes/auth-routes';
import {
  EmailService,
  buildOtpEmailTemplate,
  buildLoginNotificationTemplate,
  sanitizeHeaderValue,
  dotStuffSmtpBody,
} from './services/email-service';
import {
  OtpService,
  OTP_EXPIRY_MS,
  OTP_RATE_LIMIT_WINDOW_MS,
  OTP_MAX_ATTEMPTS,
  generateNumericOtp,
  hashOtp,
} from './auth/otp-service';
import {
  handleSubscriptionStatus,
  handleStartTrial,
  handleRefreshSubscription,
  handleBackupQuotaStatus,
  handleBackupAuthorize,
  handleCreateOrder,
  handleVerifyPayment,
  handleRazorpayWebhook,
} from './routes/subscription-routes';
import {
  handleAdminAnalytics,
  handleAdminInstitutes,
  handleAdminSubscriptions,
  handleAdminSubscriptionDetails,
  handleAdminGrantTrial,
  handleAdminActivateSubscription,
  handleAdminExtendSubscription,
  handleAdminRevokeSubscription,
  handleAdminAuditLogs,
  handleAdminGetPlans,
  handleAdminCreatePlan,
  handleAdminUpdatePlanById,
  handleAdminDuplicatePlan,
  handleAdminSetPlanStatus,
  handleAdminDeletePlan,
  handleAdminUpdatePlans,
  handleAdminTriggerExpiry,
  handleAdminGetFeatures,
  handleAdminUpdateFeatures,
  handleAdminDeleteFeatureOverride,
  handleAdminUpdateInstituteRestrictions,
  handleAdminCreateInstitute,
  handleAdminUpdateInstitute,
  handleAdminInstituteLifecycle,
  handleAdminDeleteInstitute,
  handleAdminListPayments,
  handleAdminListTrials,
  handleAdminCancelSubscription,
  handleAdminRestoreSubscription,
  handleAdminRevalidateLicense,
  handleAdminReconcilePayment,
  handleAdminGetAppConfig,
  handleAdminUpdateAppConfig,
  handleAdminAnnouncementQueueStatus,
  handleAdminListAnnouncements,
  handleAdminProcessAnnouncementQueue,
  handleAdminSaveAnnouncement,
  handleAdminPreviewAnnouncement,
  handleAdminDeleteAnnouncement,
} from './routes/admin-routes';

export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    // Fail-closed production config validation (runs on every request for defense-in-depth)
    try {
      validateProductionConfig(env);
    } catch (err) {
      const error = err instanceof Error ? err : new Error(String(err));
      console.error('[SECURITY_CONFIG_ERROR]', error.message);
      return new Response(
        JSON.stringify({
          success: false,
          error: {
            code: 'SECURITY_CONFIG_ERROR',
            message: error.message,
          },
        }),
        {
          status: 500,
          headers: { 'Content-Type': 'application/json' },
        }
      );
    }

    const allowedOriginsConfig = env.ALLOWED_ORIGINS || env.PUBLIC_APP_ORIGIN;
    const cors = resolveCorsOrigin(request, allowedOriginsConfig);

    // 1. Handle CORS preflight
    if (request.method === 'OPTIONS') {
      return handleCors(request, allowedOriginsConfig);
    }

    // 2. Reject unauthorized browser origins for state-changing or data requests
    if (request.headers.get('Origin') && !cors.isAllowed) {
      return new Response(
        JSON.stringify({
          success: false,
          error: {
            code: 'FORBIDDEN',
            message: 'CORS origin not allowed by server policy',
          },
        }),
        {
          status: 403,
          headers: { 'Content-Type': 'application/json' },
        }
      );
    }

    const allowOrigin = cors.allowOriginHeader;
    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/, '') || '/';
    const method = request.method.toUpperCase();

    // 3b. Early webhook signature verification for /subscription/webhook (before rate limiting)
    // This ensures invalid signatures are rejected without consuming rate limit quota
    if (path === '/subscription/webhook' && method === 'POST') {
      const signatureHeader =
        request.headers.get('X-Razorpay-Signature') ||
        request.headers.get('x-razorpay-signature');
      const webhookSecret = env.RAZORPAY_WEBHOOK_SECRET;
      if (!webhookSecret || webhookSecret.trim().length === 0) {
        return errorResponse(new Error('Razorpay webhook secret not configured'), allowOrigin);
      }
      if (!signatureHeader) {
        return errorResponse(new AppError('Missing X-Razorpay-Signature header', 400), allowOrigin);
      }
      const rawBody = await request.text();
      const encoder = new TextEncoder();
      const keyData = encoder.encode(webhookSecret);
      const key = await crypto.subtle.importKey(
        'raw',
        keyData,
        { name: 'HMAC', hash: 'SHA-256' },
        false,
        ['sign']
      );
      const signatureBuffer = await crypto.subtle.sign('HMAC', key, encoder.encode(rawBody));
      if (!verifySignatureConstantTime(signatureBuffer, signatureHeader)) {
        return errorResponse(new AppError('Invalid webhook signature', 400, 'INVALID_WEBHOOK_SIGNATURE'), allowOrigin);
      }
      // Re-create request with consumed body for downstream handler
      request = new Request(request, { body: rawBody });
    }

    // 3. Request Body Size Enforcement (1MB max payload to prevent DoS)
    const MAX_BODY_SIZE = 1024 * 1024;
    const contentLength = request.headers.get('content-length');
    if (contentLength && parseInt(contentLength, 10) > MAX_BODY_SIZE) {
      return new Response(
        JSON.stringify({
          success: false,
          error: {
            code: 'PAYLOAD_TOO_LARGE',
            message: 'Request payload exceeds 1MB limit',
          },
        }),
        {
          status: 413,
          headers: {
            'Content-Type': 'application/json',
            ...(allowOrigin ? { 'Access-Control-Allow-Origin': allowOrigin } : {}),
          },
        }
      );
    }

    // 4. Category-specific rate limiting
    // Note: For authenticated routes (/admin/*, /subscription/*, /backup/*), rate limiting is applied
    // AFTER JWT verification in the respective route handlers using verified UID.
    // Here we only rate limit public/unauthenticated endpoints.
    let rateLimitResult: { allowed: boolean; headers: Record<string, string>; retryAfter?: number };
    if (path.startsWith('/auth/otp/')) {
      rateLimitResult = await createRateLimiter(env, 'otp')(request, rateLimitKeys.byIp);
    } else if (path.startsWith('/auth/')) {
      rateLimitResult = await createRateLimiter(env, 'auth')(request, rateLimitKeys.byIp);
    } else if (path === '/subscription/webhook') {
      rateLimitResult = await createRateLimiter(env, 'subscription')(request, rateLimitKeys.byIp);
    } else if (path === '/subscription/plans' || path === '/subscription/features') {
      rateLimitResult = await createRateLimiter(env, 'public')(request, rateLimitKeys.byIp);
    } else if (path.startsWith('/admin/') || path.startsWith('/subscription/') || path.startsWith('/backup/')) {
      // Skip top-level rate limiting; applied after auth in route handlers
      rateLimitResult = { allowed: true, headers: {}, retryAfter: undefined };
    } else {
      rateLimitResult = await createRateLimiter(env, 'public')(request, rateLimitKeys.byIp);
    }

    if (!rateLimitResult.allowed) {
      return new Response(
        JSON.stringify({
          success: false,
          error: {
            code: 'RATE_LIMIT_EXCEEDED',
            message: 'Too many requests. Please try again later.',
            retryAfter: rateLimitResult.retryAfter,
          },
        }),
        {
          status: 429,
          headers: {
            'Content-Type': 'application/json',
            'Retry-After': (rateLimitResult.retryAfter || 60).toString(),
            ...rateLimitResult.headers,
            ...(allowOrigin ? { 'Access-Control-Allow-Origin': allowOrigin } : {}),
          },
        }
      );
    }

    try {
      const firestore = new FirestoreClient(env);

      // Public routes
      if (path === '/health' && method === 'GET') {
        return await handleHealth(firestore, allowOrigin);
      }
      if (path === '/subscription/plans' && method === 'GET') {
        return await handlePlans(firestore, allowOrigin);
      }
      if (path === '/subscription/features' && method === 'GET') {
        return await handleFeatures(firestore, allowOrigin);
      }
      if (path === '/app/config' && method === 'GET') {
        return await handlePublicAppConfig(request, firestore, allowOrigin);
      }

      // Auth OTP & Login Notification routes
      if (path === '/auth/otp/send' && method === 'POST') {
        return await handleSendOtp(request, env, firestore, allowOrigin);
      }
      if (path === '/auth/otp/verify' && method === 'POST') {
        return await handleVerifyOtp(request, env, firestore, allowOrigin);
      }
      if (path === '/auth/login-notify' && method === 'POST') {
        return await handleLoginNotify(request, env, firestore, allowOrigin);
      }

      // Subscription authenticated routes
      if (path === '/subscription/status' && method === 'GET') {
        return await handleSubscriptionStatus(request, env, firestore, allowOrigin);
      }
      if (path === '/subscription/start-trial' && method === 'POST') {
        return await handleStartTrial(request, env, firestore, allowOrigin);
      }
      if (path === '/subscription/refresh' && method === 'POST') {
        return await handleRefreshSubscription(request, env, firestore, allowOrigin);
      }
      if (path === '/subscription/create-order' && method === 'POST') {
        return await handleCreateOrder(request, env, firestore, allowOrigin);
      }
      if (path === '/subscription/verify-payment' && method === 'POST') {
        return await handleVerifyPayment(request, env, firestore, allowOrigin);
      }
      if (path === '/subscription/webhook' && method === 'POST') {
        return await handleRazorpayWebhook(request, env, firestore, allowOrigin);
      }

      // Backup & Restore daily quota routes (authenticated)
      if (path === '/backup/quota' && method === 'GET') {
        return await handleBackupQuotaStatus(request, env, firestore, allowOrigin);
      }
      if (path === '/backup/authorize' && method === 'POST') {
        return await handleBackupAuthorize(request, env, firestore, allowOrigin);
      }

      // Admin redirect
      if (path === '/admin' && method === 'GET') {
        const redirectUrl =
          env.ADMIN_DASHBOARD_URL && env.ADMIN_DASHBOARD_URL.trim().length > 0
            ? env.ADMIN_DASHBOARD_URL.trim()
            : 'http://localhost:3000';
        return Response.redirect(redirectUrl, 302);
      }

      // Admin API routes
      if (path === '/admin/analytics' && method === 'GET') {
        return await handleAdminAnalytics(request, env, firestore, allowOrigin);
      }
      if (path === '/admin/institutes' && method === 'GET') {
        return await handleAdminInstitutes(request, env, firestore, allowOrigin);
      }
      if (path === '/admin/institutes' && method === 'POST') {
        return await handleAdminCreateInstitute(request, env, firestore, allowOrigin);
      }
      if (path === '/admin/institutes/suspend' && method === 'POST') {
        return await handleAdminInstituteLifecycle(request, 'suspended', env, firestore, allowOrigin);
      }
      if (path === '/admin/institutes/reactivate' && method === 'POST') {
        return await handleAdminInstituteLifecycle(request, 'active', env, firestore, allowOrigin);
      }
      if (path === '/admin/institutes/archive' && method === 'POST') {
        return await handleAdminInstituteLifecycle(request, 'archived', env, firestore, allowOrigin);
      }
      if (path === '/admin/institutes/restore' && method === 'POST') {
        return await handleAdminInstituteLifecycle(request, 'active', env, firestore, allowOrigin);
      }
      if (path.startsWith('/admin/institutes/') && path !== '/admin/institutes/restrictions') {
        const instId = decodeURIComponent(path.substring('/admin/institutes/'.length));
        if (instId && !instId.includes('/')) {
          if (method === 'PUT') {
            return await handleAdminUpdateInstitute(request, instId, env, firestore, allowOrigin);
          }
          if (method === 'DELETE') {
            return await handleAdminDeleteInstitute(request, instId, env, firestore, allowOrigin);
          }
        }
      }
      if (path === '/admin/subscriptions' && method === 'GET') {
        return await handleAdminSubscriptions(request, env, firestore, allowOrigin);
      }
      if (path.startsWith('/admin/subscriptions/') && method === 'GET') {
        const id = path.substring('/admin/subscriptions/'.length);
        return await handleAdminSubscriptionDetails(request, id, env, firestore, allowOrigin);
      }
      if (path === '/admin/trials/grant' && method === 'POST') {
        return await handleAdminGrantTrial(request, env, firestore, allowOrigin);
      }
      if (path === '/admin/subscriptions/activate' && method === 'POST') {
        return await handleAdminActivateSubscription(request, env, firestore, allowOrigin);
      }
      if (path === '/admin/subscriptions/extend' && method === 'POST') {
        return await handleAdminExtendSubscription(request, env, firestore, allowOrigin);
      }
      if (path === '/admin/subscriptions/revoke' && method === 'POST') {
        return await handleAdminRevokeSubscription(request, env, firestore, allowOrigin);
      }
      if (path === '/admin/subscriptions/cancel' && method === 'POST') {
        return await handleAdminCancelSubscription(request, env, firestore, allowOrigin);
      }
      if (path === '/admin/subscriptions/restore' && method === 'POST') {
        return await handleAdminRestoreSubscription(request, env, firestore, allowOrigin);
      }
      if (path === '/admin/payments' && method === 'GET') {
        return await handleAdminListPayments(request, env, firestore, allowOrigin);
      }
      if (path === '/admin/payments/reconcile' && method === 'POST') {
        return await handleAdminReconcilePayment(request, env, firestore, allowOrigin);
      }
      if (path === '/admin/trials' && method === 'GET') {
        return await handleAdminListTrials(request, env, firestore, allowOrigin);
      }
      if (path === '/admin/licenses/revalidate' && method === 'POST') {
        return await handleAdminRevalidateLicense(request, env, firestore, allowOrigin);
      }
      if (path === '/admin/app-config' && method === 'GET') {
        return await handleAdminGetAppConfig(request, env, firestore, allowOrigin);
      }
      if (path === '/admin/app-config' && method === 'POST') {
        return await handleAdminUpdateAppConfig(request, env, firestore, allowOrigin);
      }
      if (path === '/admin/announcements' && method === 'GET') {
        return await handleAdminListAnnouncements(request, env, firestore, allowOrigin);
      }
      if (path === '/admin/announcements' && method === 'POST') {
        return await handleAdminSaveAnnouncement(request, env, firestore, allowOrigin);
      }
      if (path === '/admin/announcements/preview' && method === 'POST') {
        return await handleAdminPreviewAnnouncement(request, env, firestore, allowOrigin);
      }
      if (path.startsWith('/admin/announcements/')) {
        const rest = path.substring('/admin/announcements/'.length);
        if (rest.endsWith('/process-queue') && method === 'POST') {
          const annId = decodeURIComponent(rest.slice(0, -'/process-queue'.length));
          if (annId && !annId.includes('/')) {
            return await handleAdminProcessAnnouncementQueue(request, annId, env, firestore, allowOrigin);
          }
        }
        if (rest.endsWith('/queue-status') && method === 'GET') {
          const annId = decodeURIComponent(rest.slice(0, -'/queue-status'.length));
          if (annId && !annId.includes('/')) {
            return await handleAdminAnnouncementQueueStatus(request, annId, env, firestore, allowOrigin);
          }
        }
        const annId = decodeURIComponent(rest);
        if (method === 'DELETE' && annId && !annId.includes('/')) {
          return await handleAdminDeleteAnnouncement(request, annId, env, firestore, allowOrigin);
        }
      }
      if (path === '/admin/plans' && method === 'GET') {
        return await handleAdminGetPlans(request, env, firestore, allowOrigin);
      }
      if (path === '/admin/plans' && method === 'POST') {
        return await handleAdminCreatePlan(request, env, firestore, allowOrigin);
      }
      if (path === '/admin/plans' && method === 'PUT') {
        return await handleAdminUpdatePlans(request, env, firestore, allowOrigin);
      }
      if (path.startsWith('/admin/plans/')) {
        const rest = path.substring('/admin/plans/'.length);
        if (rest.endsWith('/duplicate') && method === 'POST') {
          const planId = decodeURIComponent(rest.slice(0, -'/duplicate'.length));
          return await handleAdminDuplicatePlan(request, planId, env, firestore, allowOrigin);
        }
        if (rest.endsWith('/status') && method === 'PATCH') {
          const planId = decodeURIComponent(rest.slice(0, -'/status'.length));
          return await handleAdminSetPlanStatus(request, planId, env, firestore, allowOrigin);
        }
        const planId = decodeURIComponent(rest);
        if (planId && !planId.includes('/')) {
          if (method === 'PUT') {
            return await handleAdminUpdatePlanById(request, planId, env, firestore, allowOrigin);
          }
          if (method === 'DELETE') {
            return await handleAdminDeletePlan(request, planId, env, firestore, allowOrigin);
          }
        }
      }
      if (path === '/admin/audit-logs' && method === 'GET') {
        return await handleAdminAuditLogs(request, env, firestore, allowOrigin);
      }
      if (path === '/admin/cron/trigger-expiry' && method === 'POST') {
        return await handleAdminTriggerExpiry(request, env, firestore, allowOrigin);
      }
      if (path === '/admin/features' && method === 'GET') {
        return await handleAdminGetFeatures(request, env, firestore, allowOrigin);
      }
      if (path === '/admin/features' && method === 'POST') {
        return await handleAdminUpdateFeatures(request, env, firestore, allowOrigin);
      }
      if (path.startsWith('/admin/features/') && method === 'DELETE') {
        const featureId = decodeURIComponent(path.substring('/admin/features/'.length));
        if (featureId && !featureId.includes('/')) {
          return await handleAdminDeleteFeatureOverride(request, featureId, env, firestore, allowOrigin);
        }
      }
      if (path === '/admin/institutes/restrictions' && method === 'POST') {
        return await handleAdminUpdateInstituteRestrictions(request, env, firestore, allowOrigin);
      }

      // Not found
      return new Response(
        JSON.stringify({
          success: false,
          error: {
            code: 'NOT_FOUND',
            message: `Route ${method} ${path} not found on ryubreed-subscription-api`,
          },
        }),
        {
          status: 404,
          headers: {
            'Content-Type': 'application/json',
            ...(allowOrigin ? { 'Access-Control-Allow-Origin': allowOrigin } : {}),
          },
        }
      );
    } catch (err) {
      return errorResponse(err, allowOrigin);
    }
  },

  async scheduled(event: ScheduledEvent, env: Env, ctx: ExecutionContext): Promise<void> {
    console.log(`[Cron Trigger] Hourly subscription expiry & reminder run started at ${new Date().toISOString()}`);
    const firestore = new FirestoreClient(env);
    const expiryService = new ExpiryService(env, firestore);

    ctx.waitUntil(
      expiryService
        .processDailyExpirations()
        .then((result) => {
          console.log(
            `[Cron Trigger] Complete. Processed: ${result.processed}, Expired: ${result.expired}, Notifications Sent: ${result.notificationsSent}`
          );
        })
        .catch((err) => {
          console.error('[Cron Trigger Error] Failed hourly processing:', err);
        })
    );

    ctx.waitUntil(
      processDueAnnouncements(env, firestore)
        .then((result) => {
          console.log(
            `[Cron Trigger] Announcements complete. Processed: ${result.processed}, Published: ${result.published}, Pushed: ${result.pushed}, Failed: ${result.failed}, Expired: ${result.expired}`
          );
        })
        .catch((err) => {
          console.error('[Cron Trigger Error] Failed announcement processing:', err);
        })
    );
  },
};

export {
  SubscriptionService,
  TrialService,
  BackupQuotaService,
  PaymentService,
  ExpiryService,
  AdminService,
  AnalyticsService,
  FirestoreClient,
  SUBSCRIPTION_PLANS,
  SCREEN_KEYS,
  FEATURE_KEYS,
  CANONICAL_FEATURES,
  isKnownFeatureId,
  resolveEffectiveEntitlements,
  updateGlobalFeatureOverrides,
  handleAdminUpdateFeatures,
  handleAdminUpdateInstituteRestrictions,
  handleAdminRevalidateLicense,
  resolveAppConfig,
  updateAppConfig,
  enqueueAnnouncementPush,
  getAnnouncementQueueStatus,
  listAnnouncements,
  listActiveAnnouncementsForInstitute,
  previewAnnouncementAudience,
  processAnnouncementPushBatch,
  processDueAnnouncements,
  saveAnnouncement,
  deleteAnnouncement,
  PUSH_BATCH_SIZE,
  normalizePlanDef,
  sanitizePlanPayload,
  createDynamicPlan,
  updateDynamicPlan,
  setDynamicPlanStatus,
  deleteOrArchiveDynamicPlan,
  DEFAULT_TRIAL_DAYS,
  timingSafeEqualBytes,
  timingSafeEqualStrings,
  hexToBytes,
  verifySignatureConstantTime,
  rateLimitKeys,
  EmailService,
  buildOtpEmailTemplate,
  buildLoginNotificationTemplate,
  sanitizeHeaderValue,
  dotStuffSmtpBody,
  OtpService,
  OTP_EXPIRY_MS,
  OTP_RATE_LIMIT_WINDOW_MS,
  OTP_MAX_ATTEMPTS,
  generateNumericOtp,
  hashOtp,
  validateProductionConfig,
  resolveMatchedInstitutesPaginated,
  resolveInstituteFcmTokens,
  signLicensePayload,
  verifySignedLicenseEnvelope,
  createRateLimiter,
  withAdminIdempotency,
  AnnouncementTargetTypeValues,
};
