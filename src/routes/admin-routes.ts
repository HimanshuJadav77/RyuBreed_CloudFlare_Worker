import { Env } from '../config';
import { FirestoreClient } from '../firebase/firestore';
import { verifyFirebaseIdToken } from '../auth/firebase-token';
import { verifyAdminUser } from '../auth/admin-auth';
import { AdminService } from '../admin/admin-service';
import { AnalyticsService } from '../admin/analytics-service';
import { SubscriptionService } from '../subscription/subscription-service';
import { TrialService } from '../subscription/trial-service';
import { ExpiryService } from '../subscription/expiry-service';
import {
  createDynamicPlan,
  deleteOrArchiveDynamicPlan,
  duplicateDynamicPlan,
  replaceDynamicPlans,
  resolvePlanCatalogDoc,
  setDynamicPlanStatus,
  updateDynamicPlan,
} from '../subscription/plans';
import { timingSafeEqualStrings } from '../subscription/payment-service';
import {
  ALWAYS_ACCESSIBLE_ROUTES,
  GlobalFeatureOverride,
  GlobalFeaturesDoc,
  isKnownFeatureId,
  resolveFeatureRegistry,
  updateGlobalFeatureOverrides,
} from '../subscription/feature-registry';
import { resolveAppConfig, updateAppConfig } from '../subscription/app-config';
import {
  deleteAnnouncement,
  getAnnouncementQueueStatus,
  listAnnouncements,
  previewAnnouncementAudience,
  processAnnouncementPushBatch,
  saveAnnouncement,
} from '../subscription/announcements';
import { nowIso } from '../utils/dates';
import { jsonResponse } from '../utils/response';
import { UnauthorizedError, AppError, ForbiddenError } from '../utils/errors';
import { assertRequiredNumber, assertRequiredString, parseJsonBody } from '../utils/validation';
import { createRateLimiter, rateLimitKeys } from '../utils/rate-limiter';

/**
 * Extracts and normalizes Bearer token from Authorization header.
 * Handles case-insensitive "Bearer" prefix and trims whitespace.
 */
function extractBearerToken(authHeader: string | null): string | null {
  if (!authHeader) return null;
  const parts = authHeader.trim().split(/\s+/);
  if (parts.length !== 2) return null;
  if (parts[0].toLowerCase() !== 'bearer') return null;
  return parts[1].trim();
}

async function authenticateAdmin(request: Request, env: Env, firestore: FirestoreClient) {
  const authHeader = request.headers.get('Authorization');
  const apiKeyHeader = request.headers.get('X-Admin-Api-Key');

  // 1. Constant-time Server-to-Server Authentication via ADMIN_API_KEY
  if (env.ADMIN_API_KEY && env.ADMIN_API_KEY.trim().length > 0) {
    const expectedKey = env.ADMIN_API_KEY.trim();
    const serverAdminUid = env.ADMIN_ID || env.ADMIN_UID || env.ADMIN_BOOTSTRAP_UID || 'node_admin_server';
    if (apiKeyHeader && timingSafeEqualStrings(apiKeyHeader.trim(), expectedKey)) {
      // Apply admin rate limiting for API key auth
      await applyAdminRateLimit(env, serverAdminUid);
      return { uid: serverAdminUid, role: 'admin' };
    }
    // Normalize Bearer auth header: case-insensitive "Bearer" prefix, trim spaces
    const bearerToken = extractBearerToken(authHeader);
    if (bearerToken && timingSafeEqualStrings(bearerToken, expectedKey)) {
      await applyAdminRateLimit(env, serverAdminUid);
      return { uid: serverAdminUid, role: 'admin' };
    }
  }

  // 2. Firebase ID Token Verification + revocation + admin role check
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    throw new UnauthorizedError('Missing or malformed Authorization header');
  }

  const token = authHeader.substring(7).trim();
  const user = await verifyFirebaseIdToken(token, env.FIREBASE_PROJECT_ID, env);
  await verifyAdminUser(user.uid, env, firestore);

  // Apply admin rate limiting using verified UID
  await applyAdminRateLimit(env, user.uid);

  return user;
}

async function applyAdminRateLimit(env: Env, adminUid: string): Promise<void> {
  const rateLimit = createRateLimiter(env, 'admin');
  const result = await rateLimit(new Request('http://internal'), () => `uid:${adminUid}`);
  if (!result.allowed) {
    throw new ForbiddenError(`Rate limit exceeded. Retry after ${result.retryAfter} seconds.`);
  }
}

export async function withAdminIdempotency<T>(
  request: Request,
  bodyKey: string | undefined,
  firestore: FirestoreClient,
  adminUid: string,
  metadata: Record<string, unknown>,
  origin: string | null,
  action: () => Promise<T>
): Promise<Response> {
  const idempotencyKey =
    (typeof bodyKey === 'string' ? bodyKey : undefined) ||
    request.headers.get('idempotency-key') ||
    undefined;

  if (idempotencyKey && idempotencyKey.trim().length > 0) {
    const trimmedKey = idempotencyKey.trim();
    const cacheKey = `admin_idempotency/${adminUid}_${trimmedKey}`;
    const cached = await firestore.getDocument<{ result?: T; expiresAt?: string }>(cacheKey);
    if (cached?.result) {
      return jsonResponse({ success: true, data: cached.result, idempotentReplay: true }, 200, origin);
    }
    const result = await action();
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(); // 24-hour TTL
    await firestore.setDocument(cacheKey, {
      adminUid,
      idempotencyKey: trimmedKey,
      ...metadata,
      result,
      createdAt: new Date().toISOString(),
      expiresAt,
    });
    return jsonResponse({ success: true, data: result }, 200, origin);
  }

  const result = await action();
  return jsonResponse({ success: true, data: result }, 200, origin);
}

export async function handleAdminAnalytics(
  request: Request,
  env: Env,
  firestore: FirestoreClient,
  origin: string | null = null
): Promise<Response> {
  await authenticateAdmin(request, env, firestore);
  const analytics = new AnalyticsService(firestore);
  const data = await analytics.getOverview();
  return jsonResponse({ success: true, data }, 200, origin);
}

export async function handleAdminInstitutes(
  request: Request,
  env: Env,
  firestore: FirestoreClient,
  origin: string | null = null
): Promise<Response> {
  await authenticateAdmin(request, env, firestore);
  const url = new URL(request.url);
  const search = url.searchParams.get('search') || undefined;
  const adminService = new AdminService(firestore);
  const data = await adminService.listInstitutes(search);
  return jsonResponse({ success: true, count: data.length, data }, 200, origin);
}

export async function handleAdminSubscriptions(
  request: Request,
  env: Env,
  firestore: FirestoreClient,
  origin: string | null = null
): Promise<Response> {
  await authenticateAdmin(request, env, firestore);
  const url = new URL(request.url);
  const status = url.searchParams.get('status') || undefined;
  const adminService = new AdminService(firestore);
  const data = await adminService.listSubscriptions(status);
  return jsonResponse({ success: true, count: data.length, data }, 200, origin);
}

export async function handleAdminSubscriptionDetails(
  request: Request,
  subscriptionId: string,
  env: Env,
  firestore: FirestoreClient,
  origin: string | null = null
): Promise<Response> {
  await authenticateAdmin(request, env, firestore);
  const adminService = new AdminService(firestore);
  const data = await adminService.getSubscription(subscriptionId);
  return jsonResponse({ success: true, data }, 200, origin);
}

export async function handleAdminGrantTrial(
  request: Request,
  env: Env,
  firestore: FirestoreClient,
  origin: string | null = null
): Promise<Response> {
  const body = await parseJsonBody(request);
  const admin = await authenticateAdmin(request, env, firestore);

  const instituteId = assertRequiredString(body.instituteId, 'instituteId');
  const durationDays = assertRequiredNumber(body.durationDays, 'durationDays', 0.01);
  const reason = assertRequiredString(body.reason, 'reason');

  return withAdminIdempotency(
    request,
    body.idempotencyKey as string | undefined,
    firestore,
    admin.uid,
    { instituteId },
    origin,
    () => new TrialService(firestore).grantAdminTrial(instituteId, durationDays, reason, admin.uid)
  );
}

export async function handleAdminActivateSubscription(
  request: Request,
  env: Env,
  firestore: FirestoreClient,
  origin: string | null = null
): Promise<Response> {
  const body = await parseJsonBody(request);
  const admin = await authenticateAdmin(request, env, firestore);

  const instituteId = assertRequiredString(body.instituteId, 'instituteId');
  const planTier = assertRequiredString(body.planTier ?? body.planId, 'planTier');
  const durationDaysOverride =
    typeof body.durationDays === 'number' && body.durationDays > 0
      ? body.durationDays
      : undefined;
  const durationMonths = durationDaysOverride !== undefined
    ? 1
    : assertRequiredNumber(body.durationMonths ?? 12, 'durationMonths', 1);
  const reason = typeof body.reason === 'string' && body.reason.trim().length > 0
    ? body.reason.trim()
    : 'Admin plan activation';

  return withAdminIdempotency(
    request,
    body.idempotencyKey as string | undefined,
    firestore,
    admin.uid,
    { instituteId, planTier },
    origin,
    () =>
      new AdminService(firestore).activateSubscription(
        instituteId,
        planTier,
        durationMonths,
        reason,
        admin.uid,
        durationDaysOverride
      )
  );
}

export async function handleAdminExtendSubscription(
  request: Request,
  env: Env,
  firestore: FirestoreClient,
  origin: string | null = null
): Promise<Response> {
  const body = await parseJsonBody(request);
  const admin = await authenticateAdmin(request, env, firestore);

  const subscriptionId = assertRequiredString(body.subscriptionId, 'subscriptionId');
  const days = assertRequiredNumber(body.days, 'days', 1);
  const reason = assertRequiredString(body.reason, 'reason');

  return withAdminIdempotency(
    request,
    body.idempotencyKey as string | undefined,
    firestore,
    admin.uid,
    { subscriptionId },
    origin,
    () => new AdminService(firestore).extendSubscription(subscriptionId, days, reason, admin.uid)
  );
}

export async function handleAdminRevokeSubscription(
  request: Request,
  env: Env,
  firestore: FirestoreClient,
  origin: string | null = null
): Promise<Response> {
  const body = await parseJsonBody(request);
  const admin = await authenticateAdmin(request, env, firestore);

  const instituteId = assertRequiredString(body.instituteId, 'instituteId');
  const reason = assertRequiredString(body.reason, 'reason');

  return withAdminIdempotency(
    request,
    body.idempotencyKey as string | undefined,
    firestore,
    admin.uid,
    { instituteId },
    origin,
    () => new TrialService(firestore).revokeSubscription(instituteId, reason, admin.uid)
  );
}

export async function handleAdminAuditLogs(
  request: Request,
  env: Env,
  firestore: FirestoreClient,
  origin: string | null = null
): Promise<Response> {
  await authenticateAdmin(request, env, firestore);
  const adminService = new AdminService(firestore);
  const data = await adminService.listAuditLogs();
  return jsonResponse({ success: true, count: data.length, data }, 200, origin);
}

export async function handleAdminGetPlans(
  request: Request,
  env: Env,
  firestore: FirestoreClient,
  origin: string | null = null
): Promise<Response> {
  await authenticateAdmin(request, env, firestore);
  const catalog = await resolvePlanCatalogDoc(firestore);
  return jsonResponse(
    {
      success: true,
      plans: catalog.plans,
      plansVersion: catalog.plansVersion,
      trialDurationDays: catalog.trialDurationDays,
    },
    200,
    origin
  );
}

export async function handleAdminCreatePlan(
  request: Request,
  env: Env,
  firestore: FirestoreClient,
  origin: string | null = null
): Promise<Response> {
  const admin = await authenticateAdmin(request, env, firestore);
  const body = await parseJsonBody(request);
  if (Array.isArray(body.plans)) {
    const saved = await replaceDynamicPlans(firestore, body.plans, admin.uid);
    return jsonResponse(
      {
        success: true,
        plans: saved.plans,
        plansVersion: saved.plansVersion,
        message: 'Subscription plans updated successfully',
      },
      200,
      origin
    );
  }
  const { plan, catalog } = await createDynamicPlan(firestore, body, admin.uid);
  return jsonResponse(
    {
      success: true,
      plan,
      plans: catalog.plans,
      plansVersion: catalog.plansVersion,
      message: `Plan "${plan.name}" created successfully`,
    },
    201,
    origin
  );
}

export async function handleAdminUpdatePlanById(
  request: Request,
  planId: string,
  env: Env,
  firestore: FirestoreClient,
  origin: string | null = null
): Promise<Response> {
  const admin = await authenticateAdmin(request, env, firestore);
  const body = await parseJsonBody(request);
  const { plan, catalog } = await updateDynamicPlan(firestore, planId, body, admin.uid);
  return jsonResponse(
    {
      success: true,
      plan,
      plans: catalog.plans,
      plansVersion: catalog.plansVersion,
      message: `Plan "${plan.name}" updated successfully`,
    },
    200,
    origin
  );
}

export async function handleAdminDuplicatePlan(
  request: Request,
  planId: string,
  env: Env,
  firestore: FirestoreClient,
  origin: string | null = null
): Promise<Response> {
  const admin = await authenticateAdmin(request, env, firestore);
  const body = await parseJsonBody(request).catch(() => ({} as Record<string, unknown>));
  const { plan, catalog } = await duplicateDynamicPlan(firestore, planId, admin.uid, {
    id: typeof body.id === 'string' ? body.id : undefined,
    name: typeof body.name === 'string' ? body.name : undefined,
  });
  return jsonResponse(
    {
      success: true,
      plan,
      plans: catalog.plans,
      plansVersion: catalog.plansVersion,
      message: `Plan duplicated as "${plan.name}"`,
    },
    201,
    origin
  );
}

export async function handleAdminSetPlanStatus(
  request: Request,
  planId: string,
  env: Env,
  firestore: FirestoreClient,
  origin: string | null = null
): Promise<Response> {
  const admin = await authenticateAdmin(request, env, firestore);
  const body = await parseJsonBody(request);
  const { plan, catalog } = await setDynamicPlanStatus(
    firestore,
    planId,
    {
      isActive: typeof body.isActive === 'boolean' ? body.isActive : undefined,
      archived: typeof body.archived === 'boolean' ? body.archived : undefined,
    },
    admin.uid
  );
  return jsonResponse(
    {
      success: true,
      plan,
      plans: catalog.plans,
      plansVersion: catalog.plansVersion,
      message: `Plan "${plan.name}" status updated`,
    },
    200,
    origin
  );
}

export async function handleAdminDeletePlan(
  request: Request,
  planId: string,
  env: Env,
  firestore: FirestoreClient,
  origin: string | null = null
): Promise<Response> {
  const admin = await authenticateAdmin(request, env, firestore);
  const url = new URL(request.url);
  const archiveOnly = url.searchParams.get('archive') === 'true';
  const { action, catalog } = await deleteOrArchiveDynamicPlan(firestore, planId, admin.uid, {
    archiveOnly,
  });
  return jsonResponse(
    {
      success: true,
      action,
      plans: catalog.plans,
      plansVersion: catalog.plansVersion,
      message:
        action === 'archived'
          ? 'Plan is referenced by historical subscriptions and was safely archived'
          : 'Plan deleted permanently',
    },
    200,
    origin
  );
}

export async function handleAdminUpdatePlans(
  request: Request,
  env: Env,
  firestore: FirestoreClient,
  origin: string | null = null
): Promise<Response> {
  const admin = await authenticateAdmin(request, env, firestore);
  const body = await parseJsonBody(request);
  if (!body.plans || !Array.isArray(body.plans) || body.plans.length === 0) {
    throw new AppError('Invalid plans configuration: Array of plans is required', 400);
  }

  const catalog = await replaceDynamicPlans(firestore, body.plans, admin.uid);
  return jsonResponse(
    {
      success: true,
      plans: catalog.plans,
      plansVersion: catalog.plansVersion,
      message: 'Subscription plans updated successfully',
    },
    200,
    origin
  );
}

export async function handleAdminTriggerExpiry(
  request: Request,
  env: Env,
  firestore: FirestoreClient,
  origin: string | null = null
): Promise<Response> {
  await authenticateAdmin(request, env, firestore);
  const adminService = new ExpiryService(env, firestore);
  const result = await adminService.processDailyExpirations();
  return jsonResponse({ success: true, result }, 200, origin);
}

export async function handleAdminGetFeatures(
  request: Request,
  env: Env,
  firestore: FirestoreClient,
  origin: string | null = null
): Promise<Response> {
  await authenticateAdmin(request, env, firestore);
  const features = await resolveFeatureRegistry(firestore);
  return jsonResponse(
    {
      success: true,
      features,
      alwaysAccessibleRoutes: ALWAYS_ACCESSIBLE_ROUTES,
    },
    200,
    origin
  );
}

export async function handleAdminUpdateFeatures(
  request: Request,
  env: Env,
  firestore: FirestoreClient,
  origin: string | null = null
): Promise<Response> {
  const admin = await authenticateAdmin(request, env, firestore);
  const body = await parseJsonBody(request);
  const rawFeatures = body.features;
  if (!rawFeatures || typeof rawFeatures !== 'object' || Array.isArray(rawFeatures)) {
    throw new AppError('Invalid features payload: object map expected', 400);
  }

  const updates = rawFeatures as Record<string, GlobalFeatureOverride>;
  const { features, previousValue, newValue, updatedKeys } =
    await updateGlobalFeatureOverrides(firestore, updates, admin.uid);
  await firestore.createDocument('', 'audit_logs', {
    action: 'GLOBAL_FEATURES_UPDATED',
    operator: admin.uid,
    target: 'system_config/features',
    updatedKeys,
    previousValue,
    newValue,
    createdAt: nowIso(),
  }, crypto.randomUUID());

  return jsonResponse(
    {
      success: true,
      features,
      message: 'Global feature registry updated successfully',
    },
    200,
    origin
  );
}

export async function handleAdminDeleteFeatureOverride(
  request: Request,
  featureId: string,
  env: Env,
  firestore: FirestoreClient,
  origin: string | null = null
): Promise<Response> {
  const admin = await authenticateAdmin(request, env, firestore);

  if (!isKnownFeatureId(featureId)) {
    throw new AppError(`Unknown feature ID: ${featureId}`, 400, 'INVALID_FEATURE_ID');
  }

  const existingDoc = await firestore
    .getDocument<GlobalFeaturesDoc>('system_config/features')
    .catch(() => null);
  
  const previousValue = existingDoc?.features?.[featureId] || {};
  const merged = { ...(existingDoc?.features || {}) };
  
  // Remove the override for this feature (reset to canonical defaults)
  delete merged[featureId];

  await firestore.setDocument('system_config/features', {
    features: merged,
    updatedAt: nowIso(),
    updatedBy: admin.uid,
  });

  await firestore.createDocument('', 'audit_logs', {
    action: 'GLOBAL_FEATURE_OVERRIDE_DELETED',
    operator: admin.uid,
    target: 'system_config/features',
    featureId,
    previousValue,
    newValue: null,
    createdAt: nowIso(),
  }, crypto.randomUUID());

  const features = await resolveFeatureRegistry(firestore);
  return jsonResponse(
    {
      success: true,
      features,
      message: `Feature override for "${featureId}" deleted, reset to defaults`,
    },
    200,
    origin
  );
}

export async function handleAdminUpdateInstituteRestrictions(
  request: Request,
  env: Env,
  firestore: FirestoreClient,
  origin: string | null = null
): Promise<Response> {
  const admin = await authenticateAdmin(request, env, firestore);
  const body = await parseJsonBody(request);
  const instituteId = assertRequiredString(body.instituteId, 'instituteId');
  const rawRestrictions = body.restrictedFeatures;
  if (!rawRestrictions || typeof rawRestrictions !== 'object' || Array.isArray(rawRestrictions)) {
    throw new AppError('Invalid restrictedFeatures payload: object map expected', 400);
  }

  const inst = await firestore.getDocument<{ restrictedFeatures?: Record<string, unknown> }>(
    `institutes/${instituteId}`
  );
  if (!inst) {
    throw new AppError(`Institute with ID ${instituteId} not found`, 404);
  }

  const previousRestrictions = inst.restrictedFeatures || {};
  const shouldMerge = body.merge === true;
  const nextRestrictions: Record<
    string,
    { restricted: boolean; reason: string; expiresAt?: string; createdBy: string; createdAt: string }
  > = {};
  const now = nowIso();

  if (shouldMerge) {
    for (const [pk, pv] of Object.entries(previousRestrictions)) {
      if (pv && typeof pv === 'object' && (pv as Record<string, unknown>).restricted === true) {
        const prevObj = pv as Record<string, unknown>;
        nextRestrictions[pk] = {
          restricted: true,
          reason: typeof prevObj.reason === 'string' && prevObj.reason.trim()
            ? prevObj.reason.trim()
            : 'Restricted by administrator',
          ...(typeof prevObj.expiresAt === 'string' && prevObj.expiresAt.trim()
            ? { expiresAt: prevObj.expiresAt.trim() }
            : {}),
          createdBy: typeof prevObj.createdBy === 'string' ? prevObj.createdBy : admin.uid,
          createdAt: typeof prevObj.createdAt === 'string' ? prevObj.createdAt : now,
        };
      }
    }
  }

  for (const [k, v] of Object.entries(rawRestrictions as Record<string, unknown>)) {
    if (!isKnownFeatureId(k)) {
      throw new AppError(`Unknown feature ID in restrictedFeatures: ${k}`, 400, 'INVALID_FEATURE_ID');
    }
    if (v === false || v === null) {
      delete nextRestrictions[k];
      continue; // Explicitly restored
    }
    if (typeof v === 'string') {
      if (!v.trim()) {
        throw new AppError(`Restriction reason is required for feature: ${k}`, 400, 'REASON_REQUIRED');
      }
      nextRestrictions[k] = {
        restricted: true,
        reason: v.trim(),
        createdBy: admin.uid,
        createdAt: now,
      };
    } else if (v && typeof v === 'object') {
      const obj = v as Record<string, unknown>;
      if (obj.restricted === false) {
        delete nextRestrictions[k];
        continue;
      }
      if (obj.restricted === true) {
        const r = typeof obj.reason === 'string' ? obj.reason.trim() : '';
        if (!r) {
          throw new AppError(`Restriction reason is required for feature: ${k}`, 400, 'REASON_REQUIRED');
        }
        let expiresAt: string | undefined;
        if (typeof obj.expiresAt === 'string' && obj.expiresAt.trim().length > 0) {
          const parsed = Date.parse(obj.expiresAt.trim());
          if (!Number.isFinite(parsed)) {
            throw new AppError(`Invalid expiresAt date for feature: ${k}`, 400, 'INVALID_DATE');
          }
          expiresAt = new Date(parsed).toISOString();
        }
        const prevEntry = (previousRestrictions[k] || {}) as Record<string, unknown>;
        nextRestrictions[k] = {
          restricted: true,
          reason: r,
          ...(expiresAt ? { expiresAt } : {}),
          createdBy: typeof prevEntry.createdBy === 'string' ? prevEntry.createdBy : admin.uid,
          createdAt: typeof prevEntry.createdAt === 'string' ? prevEntry.createdAt : now,
        };
      }
    } else {
      throw new AppError(`Invalid restriction value for feature ${k}: provide { restricted: true, reason }`, 400, 'INVALID_INPUT');
    }
  }

  await firestore.setDocument(`institutes/${instituteId}`, {
    restrictedFeatures: nextRestrictions,
    updatedAt: nowIso(),
  });

  await firestore.createDocument('', 'audit_logs', {
    action: 'INSTITUTE_RESTRICTIONS_UPDATED',
    targetInstituteId: instituteId,
    operator: admin.uid,
    previousValue: previousRestrictions,
    newValue: nextRestrictions,
    restrictedFeatureIds: Object.keys(nextRestrictions),
    createdAt: nowIso(),
  }, crypto.randomUUID());

  return jsonResponse(
    {
      success: true,
      instituteId,
      restrictedFeatures: nextRestrictions,
    },
    200,
    origin
  );
}

export async function handleAdminCreateInstitute(
  request: Request,
  env: Env,
  firestore: FirestoreClient,
  origin: string | null = null
): Promise<Response> {
  const admin = await authenticateAdmin(request, env, firestore);
  const body = await parseJsonBody(request);
  const id = assertRequiredString(body.id, 'id');
  const name = assertRequiredString(body.name, 'name');
  const email = assertRequiredString(body.email, 'email');
  const phone = typeof body.phone === 'string' ? body.phone : '';

  const service = new AdminService(firestore);
  const institute = await service.createInstitute({ id, name, email, phone }, admin.uid);
  return jsonResponse({ success: true, institute }, 200, origin);
}

export async function handleAdminUpdateInstitute(
  request: Request,
  instituteId: string,
  env: Env,
  firestore: FirestoreClient,
  origin: string | null = null
): Promise<Response> {
  const admin = await authenticateAdmin(request, env, firestore);
  const body = await parseJsonBody(request);
  const service = new AdminService(firestore);
  const result = await service.updateInstituteProfile(
    instituteId,
    {
      ...(typeof body.name === 'string' ? { name: body.name } : {}),
      ...(typeof body.email === 'string' ? { email: body.email } : {}),
      ...(typeof body.phone === 'string' ? { phone: body.phone } : {}),
    },
    admin.uid
  );
  return jsonResponse({ success: true, data: result }, 200, origin);
}

export async function handleAdminInstituteLifecycle(
  request: Request,
  targetStatus: 'active' | 'suspended' | 'archived',
  env: Env,
  firestore: FirestoreClient,
  origin: string | null = null
): Promise<Response> {
  const admin = await authenticateAdmin(request, env, firestore);
  const body = await parseJsonBody(request);
  const instituteId = assertRequiredString(body.instituteId, 'instituteId');
  const reason = typeof body.reason === 'string' ? body.reason : '';

  const service = new AdminService(firestore);
  const result = await service.setInstituteLifecycleStatus(
    instituteId,
    targetStatus,
    reason,
    admin.uid
  );
  return jsonResponse({ success: true, data: result }, 200, origin);
}

export async function handleAdminDeleteInstitute(
  request: Request,
  instituteId: string,
  env: Env,
  firestore: FirestoreClient,
  origin: string | null = null
): Promise<Response> {
  const admin = await authenticateAdmin(request, env, firestore);
  const body = await parseJsonBody(request);
  const confirmInstituteId = assertRequiredString(body.confirmInstituteId, 'confirmInstituteId');
  const reason = assertRequiredString(body.reason, 'reason');

  const service = new AdminService(firestore);
  const result = await service.deleteInstitutePermanently(
    instituteId,
    confirmInstituteId,
    reason,
    admin.uid
  );
  return jsonResponse({ success: true, data: result }, 200, origin);
}

export async function handleAdminListPayments(
  request: Request,
  env: Env,
  firestore: FirestoreClient,
  origin: string | null = null
): Promise<Response> {
  await authenticateAdmin(request, env, firestore);
  const url = new URL(request.url);
  const instituteId = url.searchParams.get('instituteId') || undefined;
  const service = new AdminService(firestore);
  const data = await service.listPayments(instituteId);
  return jsonResponse({ success: true, count: data.length, data }, 200, origin);
}

export async function handleAdminListTrials(
  request: Request,
  env: Env,
  firestore: FirestoreClient,
  origin: string | null = null
): Promise<Response> {
  await authenticateAdmin(request, env, firestore);
  const url = new URL(request.url);
  const instituteId = url.searchParams.get('instituteId') || undefined;
  const service = new AdminService(firestore);
  const data = await service.listTrials(instituteId);
  return jsonResponse({ success: true, count: data.length, data }, 200, origin);
}

export async function handleAdminCancelSubscription(
  request: Request,
  env: Env,
  firestore: FirestoreClient,
  origin: string | null = null
): Promise<Response> {
  const admin = await authenticateAdmin(request, env, firestore);
  const body = await parseJsonBody(request);
  const subscriptionId = assertRequiredString(body.subscriptionId, 'subscriptionId');
  const reason = assertRequiredString(body.reason, 'reason');
  const service = new AdminService(firestore);
  const result = await service.cancelSubscription(subscriptionId, reason, admin.uid);
  return jsonResponse({ success: true, data: result }, 200, origin);
}

export async function handleAdminRestoreSubscription(
  request: Request,
  env: Env,
  firestore: FirestoreClient,
  origin: string | null = null
): Promise<Response> {
  const admin = await authenticateAdmin(request, env, firestore);
  const body = await parseJsonBody(request);
  const subscriptionId = assertRequiredString(body.subscriptionId, 'subscriptionId');
  const reason = assertRequiredString(body.reason, 'reason');
  const service = new AdminService(firestore);
  const result = await service.restoreSubscription(subscriptionId, reason, admin.uid);
  return jsonResponse({ success: true, data: result }, 200, origin);
}

export async function handleAdminRevalidateLicense(
  request: Request,
  env: Env,
  firestore: FirestoreClient,
  origin: string | null = null
): Promise<Response> {
  const admin = await authenticateAdmin(request, env, firestore);
  const body = await parseJsonBody(request);
  const instituteId = assertRequiredString(body.instituteId, 'instituteId');
  const reason = assertRequiredString(body.reason, 'reason');

  const subService = new SubscriptionService(firestore, env);
  const status = await subService.getSubscriptionStatus(instituteId);

  await firestore.setDocument(`subscription_audit_logs/log_${Date.now()}_lic`, {
    action: 'ADMIN_LICENSE_REVALIDATED',
    instituteId,
    performedBy: admin.uid,
    oldValue: status.status,
    newValue: `${status.status} (${status.signedLicense.keyId})`,
    reason,
    timestamp: nowIso(),
  });

  return jsonResponse({ success: true, data: status }, 200, origin);
}

export async function handleAdminReconcilePayment(
  request: Request,
  env: Env,
  firestore: FirestoreClient,
  origin: string | null = null
): Promise<Response> {
  const admin = await authenticateAdmin(request, env, firestore);
  const body = await parseJsonBody(request);
  const targetId = assertRequiredString(body.targetId, 'targetId');
  const note = assertRequiredString(body.note, 'note');
  const service = new AdminService(firestore);
  const result = await service.reconcilePayment(targetId, note, admin.uid);
  return jsonResponse({ success: true, data: result }, 200, origin);
}

export async function handleAdminGetAppConfig(
  request: Request,
  env: Env,
  firestore: FirestoreClient,
  origin: string | null = null
): Promise<Response> {
  await authenticateAdmin(request, env, firestore);
  const config = await resolveAppConfig(firestore);
  return jsonResponse({ success: true, config }, 200, origin);
}

export async function handleAdminUpdateAppConfig(
  request: Request,
  env: Env,
  firestore: FirestoreClient,
  origin: string | null = null
): Promise<Response> {
  const admin = await authenticateAdmin(request, env, firestore);
  const body = await parseJsonBody(request);
  const rawConfig = (body.config && typeof body.config === 'object' ? body.config : body) as Record<string, unknown>;
  const config = await updateAppConfig(firestore, rawConfig, admin.uid);
  return jsonResponse({ success: true, config, message: 'App configuration updated.' }, 200, origin);
}

export async function handleAdminListAnnouncements(
  request: Request,
  env: Env,
  firestore: FirestoreClient,
  origin: string | null = null
): Promise<Response> {
  await authenticateAdmin(request, env, firestore);
  const announcements = await listAnnouncements(firestore);
  return jsonResponse({ success: true, announcements }, 200, origin);
}

export async function handleAdminSaveAnnouncement(
  request: Request,
  env: Env,
  firestore: FirestoreClient,
  origin: string | null = null
): Promise<Response> {
  const admin = await authenticateAdmin(request, env, firestore);
  const body = await parseJsonBody(request);
  const announcement = await saveAnnouncement(firestore, body, admin.uid, env);
  const queue = await getAnnouncementQueueStatus(firestore, announcement.id);
  return jsonResponse({ success: true, announcement, queue, message: 'Announcement saved.' }, 200, origin);
}

export async function handleAdminProcessAnnouncementQueue(
  request: Request,
  announcementId: string,
  env: Env,
  firestore: FirestoreClient,
  origin: string | null = null
): Promise<Response> {
  await authenticateAdmin(request, env, firestore);
  const result = await processAnnouncementPushBatch(env, firestore, announcementId);
  return jsonResponse({ success: true, ...result }, 200, origin);
}

export async function handleAdminAnnouncementQueueStatus(
  request: Request,
  announcementId: string,
  env: Env,
  firestore: FirestoreClient,
  origin: string | null = null
): Promise<Response> {
  await authenticateAdmin(request, env, firestore);
  const queue = await getAnnouncementQueueStatus(firestore, announcementId);
  return jsonResponse({ success: true, queue }, 200, origin);
}

export async function handleAdminPreviewAnnouncement(
  request: Request,
  env: Env,
  firestore: FirestoreClient,
  origin: string | null = null
): Promise<Response> {
  await authenticateAdmin(request, env, firestore);
  const body = await parseJsonBody(request);
  const preview = await previewAnnouncementAudience(firestore, body);
  return jsonResponse({ success: true, ...preview }, 200, origin);
}

export async function handleAdminDeleteAnnouncement(
  request: Request,
  announcementId: string,
  env: Env,
  firestore: FirestoreClient,
  origin: string | null = null
): Promise<Response> {
  const admin = await authenticateAdmin(request, env, firestore);
  const result = await deleteAnnouncement(firestore, announcementId, admin.uid);
  return jsonResponse({ success: true, ...result }, 200, origin);
}
