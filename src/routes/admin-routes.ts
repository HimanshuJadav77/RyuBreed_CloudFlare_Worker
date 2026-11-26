import { Env } from '../config';
import { FirestoreClient } from '../firebase/firestore';
import { verifyFirebaseIdToken } from '../auth/firebase-token';
import { verifyAdminUser } from '../auth/admin-auth';
import { AdminService } from '../admin/admin-service';
import { AnalyticsService } from '../admin/analytics-service';
import { TrialService } from '../subscription/trial-service';
import { ExpiryService } from '../subscription/expiry-service';
import { resolveDynamicPlans } from '../subscription/plans';
import { timingSafeEqualStrings } from '../subscription/payment-service';
import { jsonResponse } from '../utils/response';
import { UnauthorizedError, AppError } from '../utils/errors';
import { assertRequiredNumber, assertRequiredString, parseJsonBody } from '../utils/validation';

async function authenticateAdmin(request: Request, env: Env, firestore: FirestoreClient) {
  const authHeader = request.headers.get('Authorization');
  const apiKeyHeader = request.headers.get('X-Admin-Api-Key');

  // 1. Constant-time Server-to-Server Authentication via ADMIN_API_KEY
  if (env.ADMIN_API_KEY && env.ADMIN_API_KEY.trim().length > 0) {
    const expectedKey = env.ADMIN_API_KEY.trim();
    const serverAdminUid = env.ADMIN_ID || env.ADMIN_UID || env.ADMIN_BOOTSTRAP_UID || 'node_admin_server';
    if (apiKeyHeader && timingSafeEqualStrings(apiKeyHeader.trim(), expectedKey)) {
      return { uid: serverAdminUid, role: 'admin' };
    }
    if (
      authHeader &&
      authHeader.startsWith('Bearer ') &&
      timingSafeEqualStrings(authHeader.substring(7).trim(), expectedKey)
    ) {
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

  return user;
}

async function withAdminIdempotency<T>(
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
    const cached = await firestore.getDocument<{ result?: T }>(cacheKey);
    if (cached?.result) {
      return jsonResponse({ success: true, data: cached.result, idempotentReplay: true }, 200, origin);
    }
    const result = await action();
    await firestore.setDocument(cacheKey, {
      adminUid,
      idempotencyKey: trimmedKey,
      ...metadata,
      result,
      createdAt: new Date().toISOString(),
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
  const durationMonths = assertRequiredNumber(body.durationMonths ?? 12, 'durationMonths', 1);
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
    () => new AdminService(firestore).activateSubscription(instituteId, planTier, durationMonths, reason, admin.uid)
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
  const plans = await resolveDynamicPlans(firestore);
  return jsonResponse({ success: true, plans }, 200, origin);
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

  const sanitizedPlans = body.plans.map((p: any) => {
    const id = assertRequiredString(p.id, 'plan.id');
    const name = assertRequiredString(p.name, 'plan.name');
    const priceINR = assertRequiredNumber(p.priceINR, 'plan.priceINR');
    if (priceINR < 1) {
      throw new AppError(`Plan price for ${name} must be at least ₹1`, 400);
    }
    const annualPriceINR =
      typeof p.annualPriceINR === 'number' && p.annualPriceINR >= 1
        ? p.annualPriceINR
        : priceINR * 12;
    const durationDays =
      typeof p.durationDays === 'number' && p.durationDays > 0 ? p.durationDays : 30;
    const features = Array.isArray(p.features)
      ? p.features.filter((f: any) => typeof f === 'string')
      : [];

    return {
      id,
      name,
      priceINR,
      annualPriceINR,
      durationDays,
      features,
    };
  });

  const payload = {
    plans: sanitizedPlans,
    updatedAt: new Date().toISOString(),
    updatedBy: admin.uid,
  };

  await firestore.setDocument('system_config/plans', payload);

  await firestore.setDocument(`subscription_audit_logs/${Date.now()}_plans_update`, {
    action: 'PLANS_UPDATED',
    adminUid: admin.uid,
    plans: sanitizedPlans,
    timestamp: new Date().toISOString(),
  });

  return jsonResponse(
    { success: true, plans: sanitizedPlans, message: 'Subscription plans updated successfully' },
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
