import { Env } from '../config';
import { FirestoreClient } from '../firebase/firestore';
import { FirebaseTokenPayload, verifyFirebaseIdToken } from '../auth/firebase-token';
import { SubscriptionService } from '../subscription/subscription-service';
import { TrialService } from '../subscription/trial-service';
import { PaymentService } from '../subscription/payment-service';
import { BackupOperationType, BackupQuotaService } from '../subscription/backup-quota-service';
import { jsonResponse } from '../utils/response';
import { UnauthorizedError, ForbiddenError } from '../utils/errors';
import { assertRequiredString, parseJsonBody } from '../utils/validation';
import { createRateLimiter, rateLimitKeys } from '../utils/rate-limiter';

async function authenticateRequest(
  request: Request,
  env: Env,
  clientSuppliedInstituteId?: string
): Promise<{ user: FirebaseTokenPayload; instituteId: string }> {
  const authHeader = request.headers.get('Authorization');
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    throw new UnauthorizedError('Missing or malformed Authorization header');
  }

  const token = authHeader.substring(7).trim();
  const user = await verifyFirebaseIdToken(token, env.FIREBASE_PROJECT_ID, env);
  const instituteId = user.uid;

  if (
    clientSuppliedInstituteId &&
    clientSuppliedInstituteId.trim().length > 0 &&
    clientSuppliedInstituteId.trim() !== instituteId
  ) {
    throw new ForbiddenError(
      'Forbidden: Cross-institute access denied. Institute ID does not match authenticated user'
    );
  }

  // Apply subscription rate limiting using verified UID
  await applySubscriptionRateLimit(env, user.uid);

  return { user, instituteId };
}

async function applySubscriptionRateLimit(env: Env, userUid: string): Promise<void> {
  const rateLimit = createRateLimiter(env, 'subscription');
  const result = await rateLimit(new Request('http://internal'), () => `uid:${userUid}`);
  if (!result.allowed) {
    throw new ForbiddenError(`Rate limit exceeded. Retry after ${result.retryAfter} seconds.`);
  }
}

async function assertInstituteOperational(
  firestore: FirestoreClient,
  instituteId: string
): Promise<void> {
  const inst = await firestore
    .getDocument<{ accountStatus?: string }>(`institutes/${instituteId}`)
    .catch(() => null);
  const accStatus = (inst?.accountStatus || 'active').toLowerCase();
  if (accStatus === 'suspended' || accStatus === 'archived') {
    throw new ForbiddenError(
      `Institute account is ${accStatus}. Operational actions are blocked.`
    );
  }
}

export async function handleSubscriptionStatus(
  request: Request,
  env: Env,
  firestore: FirestoreClient,
  origin: string | null = null
): Promise<Response> {
  const url = new URL(request.url);
  const queryInstId = url.searchParams.get('instituteId') || undefined;
  const appVersion =
    url.searchParams.get('appVersion') || request.headers.get('X-App-Version');
  const { instituteId } = await authenticateRequest(request, env, queryInstId);
  const service = new SubscriptionService(firestore, env);
  const status = await service.getSubscriptionStatus(instituteId, appVersion);

  return jsonResponse({ success: true, data: status }, 200, origin);
}

export async function handleStartTrial(
  request: Request,
  env: Env,
  firestore: FirestoreClient,
  origin: string | null = null
): Promise<Response> {
  const body = await parseJsonBody(request);
  const { user, instituteId } = await authenticateRequest(
    request,
    env,
    body.instituteId as string | undefined
  );
  await assertInstituteOperational(firestore, instituteId);
  const trialService = new TrialService(firestore);
  const result = await trialService.startAutomaticTrial(
    instituteId,
    user.uid,
    typeof user.email === 'string' ? user.email : undefined
  );

  return jsonResponse({ success: true, data: result }, 200, origin);
}

export async function handleRefreshSubscription(
  request: Request,
  env: Env,
  firestore: FirestoreClient,
  origin: string | null = null
): Promise<Response> {
  const url = new URL(request.url);
  const queryInstId = url.searchParams.get('instituteId') || undefined;
  const appVersion =
    url.searchParams.get('appVersion') || request.headers.get('X-App-Version');
  const { instituteId } = await authenticateRequest(request, env, queryInstId);
  const service = new SubscriptionService(firestore, env);
  const status = await service.getSubscriptionStatus(instituteId, appVersion);

  return jsonResponse({ success: true, refreshed: true, data: status }, 200, origin);
}

export async function handleBackupQuotaStatus(
  request: Request,
  env: Env,
  firestore: FirestoreClient,
  origin: string | null = null
): Promise<Response> {
  const url = new URL(request.url);
  const queryInstId = url.searchParams.get('instituteId') || undefined;
  const { instituteId } = await authenticateRequest(request, env, queryInstId);
  const quotaService = new BackupQuotaService(firestore, env);
  const quota = await quotaService.getQuotaStatus(instituteId);

  return jsonResponse({ success: true, data: quota }, 200, origin);
}

export async function handleBackupAuthorize(
  request: Request,
  env: Env,
  firestore: FirestoreClient,
  origin: string | null = null
): Promise<Response> {
  const body = await parseJsonBody(request);
  const { instituteId } = await authenticateRequest(
    request,
    env,
    body.instituteId as string | undefined
  );
  await assertInstituteOperational(firestore, instituteId);
  const operation = assertRequiredString(body.operation, 'operation').toLowerCase() as BackupOperationType;
  const requestId = assertRequiredString(
    body.requestId ?? request.headers.get('idempotency-key'),
    'requestId'
  );

  const quotaService = new BackupQuotaService(firestore, env);
  const result = await quotaService.authorizeOperation(instituteId, operation, requestId);

  return jsonResponse({ success: true, data: result }, 200, origin);
}

export async function handleCreateOrder(
  request: Request,
  env: Env,
  firestore: FirestoreClient,
  origin: string | null = null
): Promise<Response> {
  const body = await parseJsonBody(request);
  const { user, instituteId } = await authenticateRequest(
    request,
    env,
    body.instituteId as string | undefined
  );
  await assertInstituteOperational(firestore, instituteId);
  const planId = assertRequiredString(body.planId, 'planId');
  const isAnnual = Boolean(body.isAnnual);

  const paymentService = new PaymentService(env, firestore);
  const orderResult = await paymentService.createOrder(instituteId, planId, user.uid, isAnnual);

  return jsonResponse({ ...orderResult, data: orderResult }, 200, origin);
}

export async function handleVerifyPayment(
  request: Request,
  env: Env,
  firestore: FirestoreClient,
  origin: string | null = null
): Promise<Response> {
  const body = await parseJsonBody(request);
  const { user, instituteId } = await authenticateRequest(
    request,
    env,
    body.instituteId as string | undefined
  );

  const planId = assertRequiredString(body.planId, 'planId');
  const paymentId = assertRequiredString(body.paymentId, 'paymentId');
  const orderId = assertRequiredString(body.orderId, 'orderId');
  const signature = assertRequiredString(body.signature, 'signature');
  const idempotencyKey = body.idempotencyKey as string | undefined;

  const paymentService = new PaymentService(env, firestore);
  const verifyResult = await paymentService.verifyPayment({
    instituteId,
    planId,
    paymentId,
    orderId,
    signature,
    userUid: user.uid,
    idempotencyKey,
  });

  return jsonResponse({ success: verifyResult.success, data: verifyResult }, 200, origin);
}

export async function handleRazorpayWebhook(
  request: Request,
  env: Env,
  firestore: FirestoreClient,
  origin: string | null = null
): Promise<Response> {
  const signatureHeader =
    request.headers.get('X-Razorpay-Signature') ||
    request.headers.get('x-razorpay-signature');
  const rawBody = await request.text();
  const paymentService = new PaymentService(env, firestore);
  const result = await paymentService.processWebhook(rawBody, signatureHeader);

  return jsonResponse({ success: true, data: result }, 200, origin);
}
