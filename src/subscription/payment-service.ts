import { DynamicPlanDef, Env } from '../config';
import { FirestoreClient } from '../firebase/firestore';
import { AppError, ConflictError } from '../utils/errors';
import { addDays, nowIso, nowUtc } from '../utils/dates';
import { findPlanById, resolveDynamicPlans } from './plans';

/**
 * Decodes a 64-character hexadecimal signature string into a 32-byte Uint8Array.
 * Returns null if length is not exactly 64 or if non-hex characters are present.
 */
export function hexToBytes(hex: string): Uint8Array | null {
  if (!hex || typeof hex !== 'string') return null;
  const trimmed = hex.trim();
  if (trimmed.length !== 64) {
    return null;
  }
  const bytes = new Uint8Array(32);
  for (let i = 0; i < 64; i += 2) {
    const byte = parseInt(trimmed.slice(i, i + 2), 16);
    if (Number.isNaN(byte)) {
      return null;
    }
    bytes[i / 2] = byte;
  }
  return bytes;
}

/**
 * Constant-time byte comparison using invariant bitwise XOR accumulation loop.
 * Compatible with Cloudflare Workers (workerd) runtime without Node.js crypto.timingSafeEqual.
 */
export function timingSafeEqualBytes(a: Uint8Array, b: Uint8Array): boolean {
  if (!a || !b || a.byteLength !== b.byteLength) {
    return false;
  }
  let diff = 0;
  for (let i = 0; i < a.byteLength; i++) {
    diff |= a[i] ^ b[i];
  }
  return diff === 0;
}

/**
 * Constant-time UTF-8 string comparison to prevent timing side-channels on API keys/secrets.
 */
export function timingSafeEqualStrings(a: string, b: string): boolean {
  const encoder = new TextEncoder();
  const bufA = encoder.encode(a);
  const bufB = encoder.encode(b);
  if (bufA.byteLength !== bufB.byteLength) {
    // Run dummy comparison of equal length before returning false
    timingSafeEqualBytes(bufA, bufA);
    return false;
  }
  return timingSafeEqualBytes(bufA, bufB);
}

/**
 * Validates a Razorpay HMAC-SHA256 hex signature against an expected ArrayBuffer
 * in constant time without timing side-channel leakage.
 */
export function verifySignatureConstantTime(expectedBuffer: ArrayBuffer, receivedHex: string): boolean {
  const receivedBytes = hexToBytes(receivedHex);
  if (!receivedBytes) {
    return false;
  }
  const expectedBytes = new Uint8Array(expectedBuffer);
  return timingSafeEqualBytes(expectedBytes, receivedBytes);
}

export class PaymentService {
  private env: Env;
  private firestore: FirestoreClient;

  constructor(env: Env, firestore: FirestoreClient) {
    this.env = env;
    this.firestore = firestore;
  }

  isConfigured(): boolean {
    return Boolean(
      this.env.RAZORPAY_KEY_ID &&
      this.env.RAZORPAY_KEY_SECRET &&
      this.env.RAZORPAY_KEY_ID.trim().length > 0 &&
      this.env.RAZORPAY_KEY_SECRET.trim().length > 0
    );
  }

  async getActivePlans(): Promise<DynamicPlanDef[]> {
    return await resolveDynamicPlans(this.firestore, {
      includeArchived: false,
      includeInactive: false,
    });
  }

  async getAllPlans(): Promise<DynamicPlanDef[]> {
    return await resolveDynamicPlans(this.firestore, {
      includeArchived: true,
      includeInactive: true,
    });
  }

  async createOrder(instituteId: string, planId: string, userUid: string, isAnnual = false) {
    const plans = await this.getActivePlans();
    const plan = findPlanById(plans, planId, { allowInactiveOrArchived: false, fallbackFirst: false });
    if (!plan) {
      throw new AppError(`Invalid or inactive plan ID: ${planId}`, 400);
    }

    const effectivePrice = isAnnual
      ? (plan.annualPrice || plan.price * 12)
      : plan.price;
    const currency = (plan.currency || 'INR').toUpperCase();

    if (!this.isConfigured()) {
      return {
        success: false,
        configured: false,
        code: 'PAYMENT_GATEWAY_NOT_CONFIGURED',
        message:
          'Razorpay payment gateway credentials (RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET) are not configured on the backend. Subscriptions cannot be purchased yet. Please use the 7-day trial or contact institute administration.',
        planId: plan.id,
        amount: effectivePrice,
        amountINR: effectivePrice,
        currency,
        currencySymbol: plan.currencySymbol,
        isAnnual: Boolean(isAnnual),
      };
    }

    // Call Razorpay API to generate order
    const amountInSmallestUnit = Math.round(effectivePrice * 100);
    const authHeader = btoa(`${this.env.RAZORPAY_KEY_ID}:${this.env.RAZORPAY_KEY_SECRET}`);

    // Generate collision-resistant receipt ID: <=40 chars, prefixed, UUID-based
    // Format: rcpt_<8-char-institute>_<12-char-uuid> = ~25 chars total
    const receiptId = `rcpt_${instituteId.substring(0, 8)}_${crypto.randomUUID().replace(/-/g, '').slice(0, 12)}`;

    const res = await fetch('https://api.razorpay.com/v1/orders', {
      method: 'POST',
      headers: {
        Authorization: `Basic ${authHeader}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        amount: amountInSmallestUnit,
        currency,
        receipt: receiptId,
        notes: {
          instituteId,
          planId: plan.id,
          planVersion: String(plan.version),
          isAnnual: String(Boolean(isAnnual)),
          requestedBy: userUid,
        },
      }),
    });

    if (!res.ok) {
      const err = await res.text();
      console.error('Razorpay order creation error:', err);
      throw new AppError('Failed to initialize payment order with gateway', 502);
    }

    const orderData = (await res.json()) as { id: string; amount: number; currency: string };

    // Record order in Firestore for plan and price binding verification
    await this.firestore.setDocument(`institutes/${instituteId}/subscription_orders/${orderData.id}`, {
      orderId: orderData.id,
      instituteId,
      planId: plan.id,
      planVersion: plan.version,
      planSnapshot: plan,
      amount: effectivePrice,
      isAnnual: Boolean(isAnnual),
      currency,
      status: 'created',
      createdAt: nowIso(),
    });

    return {
      success: true,
      configured: true,
      orderId: orderData.id,
      keyId: this.env.RAZORPAY_KEY_ID,
      amount: orderData.amount,
      currency: orderData.currency || currency,
      currencySymbol: plan.currencySymbol,
      planId: plan.id,
      planName: plan.name,
      isAnnual: Boolean(isAnnual),
    };
  }

  async verifyPayment(params: {
    instituteId: string;
    planId: string;
    paymentId: string;
    orderId: string;
    signature: string;
    userUid: string;
    idempotencyKey?: string;
  }) {
    const { instituteId, planId, paymentId, orderId, signature, userUid } = params;

    if (!paymentId || !orderId || !signature) {
      throw new AppError('Missing paymentId, orderId, or signature for verification', 400);
    }

    if (!this.isConfigured()) {
      return {
        success: false,
        configured: false,
        code: 'PAYMENT_GATEWAY_NOT_CONFIGURED',
        message:
          'Payment verification is disabled: Razorpay credentials are not yet configured on the server. No fake activations are permitted.',
      };
    }

    // Validate plan exists (allow active or archived if bound to an existing created order)
    const plans = await this.getAllPlans();
    const plan = findPlanById(plans, planId, { allowInactiveOrArchived: true, fallbackFirst: false });
    if (!plan) {
      throw new AppError(`Invalid plan ID: ${planId}`, 400, 'INVALID_PLAN_ID');
    }

    // Verify HMAC-SHA256 signature first to guarantee cryptographic authenticity
    const secret = this.env.RAZORPAY_KEY_SECRET!;
    const encoder = new TextEncoder();
    const keyData = encoder.encode(secret);
    const key = await crypto.subtle.importKey(
      'raw',
      keyData,
      { name: 'HMAC', hash: 'SHA-256' },
      false,
      ['sign']
    );

    const payload = `${orderId}|${paymentId}`;
    const signatureBuffer = await crypto.subtle.sign('HMAC', key, encoder.encode(payload));

    if (!verifySignatureConstantTime(signatureBuffer, signature)) {
      throw new AppError('Invalid payment signature verification failed', 400, 'INVALID_SIGNATURE');
    }

    // Derive idempotency key from paymentId + orderId if not provided (Razorpay guarantees unique pair)
    const idempotencyKey = params.idempotencyKey || `pay_${paymentId}_${orderId}`;
    const idempotencyDocPath = `subscription_idempotency/${instituteId}_${idempotencyKey}`;

    // Check scoped idempotency cache with parameter binding validation
    const cachedIdempotency = await this.firestore.getDocument<{
      result: Record<string, unknown>;
      paymentId: string;
      orderId: string;
      instituteId: string;
      planId: string;
      amount: number;
      currency: string;
      createdAt: string;
    }>(idempotencyDocPath);

    if (cachedIdempotency) {
      // Validate that stored parameters match incoming request exactly BEFORE checking result
      // Core identity parameters (always validated)
      if (
        cachedIdempotency.paymentId !== paymentId ||
        cachedIdempotency.orderId !== orderId ||
        cachedIdempotency.instituteId !== instituteId ||
        cachedIdempotency.planId !== plan.id
      ) {
        throw new ConflictError(
          'Idempotency key reuse detected with mismatched payment parameters (order_id/payment_id/instituteId/planId)'
        );
      }
      // Optional: validate amount/currency only if present in cached document
      if (cachedIdempotency.amount !== undefined) {
        const isAnnualOrder = Boolean(cachedIdempotency.result?.isAnnual);
        const expectedPrice = isAnnualOrder ? (plan.annualPrice || plan.price * 12) : plan.price;
        if (cachedIdempotency.amount !== expectedPrice) {
          throw new ConflictError(
            'Idempotency key reuse detected with mismatched payment amount'
          );
        }
      }
      if (cachedIdempotency.currency !== undefined) {
        const expectedCurrency = (plan.currency || 'INR').toUpperCase();
        if (cachedIdempotency.currency !== expectedCurrency) {
          throw new ConflictError(
            'Idempotency key reuse detected with mismatched payment currency'
          );
        }
      }
      if (cachedIdempotency.result) {
        return cachedIdempotency.result;
      }
    }

    // Verify plan & price binding against recorded order if present
    const orderDoc = await this.firestore.getDocument<{
      planId?: string;
      amount?: number;
      currency?: string;
      isAnnual?: boolean;
      instituteId?: string;
    }>(`institutes/${instituteId}/subscription_orders/${orderId}`);

    const isAnnualOrder = Boolean(orderDoc?.isAnnual);
    const expectedPrice = isAnnualOrder
      ? (plan.annualPrice || plan.price * 12)
      : plan.price;
    const currency = (orderDoc?.currency || plan.currency || 'INR').toUpperCase();

    if (orderDoc) {
      if (orderDoc.planId && orderDoc.planId !== plan.id) {
        throw new AppError(
          `Payment tampering detected: Order ${orderId} was created for plan '${orderDoc.planId}', but verification requested '${plan.id}'`,
          400,
          'PLAN_MISMATCH'
        );
      }
      if (orderDoc.amount && orderDoc.amount !== expectedPrice) {
        throw new AppError(
          `Payment tampering detected: Order amount ${orderDoc.amount} does not match expected plan price ${expectedPrice}`,
          400,
          'AMOUNT_MISMATCH'
        );
      }
    }

    // Check duplicate payment
    const existingPayment = await this.firestore.getDocument<{
      paymentId?: string;
      subscriptionId?: string;
    }>(`subscription_payments/${paymentId}`);

    if (existingPayment) {
      throw new ConflictError(`Payment ${paymentId} has already been processed and activated`);
    }

    const startAt = nowUtc();
    const durationDays = isAnnualOrder ? 365 : (plan.durationDays || 30);
    const endAt = addDays(startAt, durationDays);
    const subscriptionId = `sub_${instituteId}_${Date.now()}`;
    const licenseKey = `LIC-PAID-${plan.id.toUpperCase()}-${Date.now().toString().slice(-6)}`;

    const result = {
      success: true,
      configured: true,
      subscriptionId,
      licenseKey,
      planId: plan.id,
      status: 'active',
      validUntil: endAt.toISOString(),
    };

    // Concurrency-safe atomic commit with existence precondition on subscription_payments/${paymentId}
    // Use cached idempotency isAnnual if available, otherwise fall back to orderDoc
    const finalIsAnnualOrder = Boolean(cachedIdempotency?.result?.isAnnual ?? orderDoc?.isAnnual ?? false);
    const finalExpectedPrice = finalIsAnnualOrder ? (plan.annualPrice || plan.price * 12) : plan.price;
    const finalCurrency = (orderDoc?.currency || plan.currency || 'INR').toUpperCase();

    try {
      await this.firestore.commitBatchWrites([
        {
          currentDocument: { exists: false },
          update: {
            name: `subscription_payments/${paymentId}`,
            fields: {
              paymentId,
              instituteId,
              orderId,
              razorpayPaymentId: paymentId,
              planId: plan.id,
              planVersion: plan.version,
              amount: finalExpectedPrice,
              isAnnual: finalIsAnnualOrder,
              currency: finalCurrency,
              status: 'captured',
              subscriptionId,
              verifiedAt: nowIso(),
              createdAt: nowIso(),
            },
          },
        },
        {
          update: {
            name: `subscriptions/${subscriptionId}`,
            fields: {
              subscriptionId,
              instituteId,
              planId: plan.id,
              planVersion: plan.version,
              planName: plan.name,
              planSnapshot: plan,
              amount: finalExpectedPrice,
              isAnnual: finalIsAnnualOrder,
              currency: finalCurrency,
              currencySymbol: plan.currencySymbol,
              status: 'active',
              startAt: startAt.toISOString(),
              endAt: endAt.toISOString(),
              source: 'razorpay',
              paymentId,
              licenseKey,
              createdBy: userUid,
              createdAt: nowIso(),
              updatedAt: nowIso(),
            },
          },
        },
        {
          update: {
            name: `institutes/${instituteId}`,
            fields: {
              subscriptionStatus: 'active',
              activeSubscriptionId: subscriptionId,
              planTier: plan.id,
              licenseKey,
              updatedAt: nowIso(),
            },
            updateMask: [
              'subscriptionStatus',
              'activeSubscriptionId',
              'planTier',
              'licenseKey',
              'updatedAt',
            ],
          },
        },
        {
          update: {
            name: `institutes/${instituteId}/license/current`,
            fields: {
              licenseKey,
              planId: plan.id,
              planVersion: plan.version,
              status: 'active',
              isTrial: false,
              paymentId,
              activatedAt: startAt.toISOString(),
              validUntil: endAt.toISOString(),
              updatedAt: nowIso(),
            },
            updateMask: [
              'licenseKey',
              'planId',
              'planVersion',
              'status',
              'isTrial',
              'paymentId',
              'activatedAt',
              'validUntil',
              'updatedAt',
            ],
          },
        },
        {
          update: {
            name: `subscription_audit_logs/log_${Date.now()}`,
            fields: {
              action: 'PAYMENT_VERIFIED_SUBSCRIPTION_ACTIVATED',
              instituteId,
              performedBy: userUid,
              oldValue: 'pending_or_trial',
              newValue: `active_${plan.id}`,
              reason: `Razorpay payment verified: ${paymentId}`,
              timestamp: nowIso(),
            },
          },
        },
        {
          update: {
            name: idempotencyDocPath,
            fields: {
              result,
              paymentId,
              orderId,
              instituteId,
              planId: plan.id,
              amount: finalExpectedPrice,
              currency: finalCurrency,
              createdAt: nowIso(),
              expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(), // 24-hour TTL
            },
          },
        },
      ]);
    } catch (err: unknown) {
      const errMsg = err instanceof Error ? err.message : String(err);
      if (
        errMsg.includes('already exists') ||
        errMsg.includes('ALREADY_EXISTS') ||
        errMsg.includes('FAILED_PRECONDITION')
      ) {
        throw new ConflictError(`Payment ${paymentId} has already been processed and activated`);
      }
      throw err;
    }

    return result;
  }

  async processWebhook(rawBody: string, signatureHeader: string | null) {
    const webhookSecret = this.env.RAZORPAY_WEBHOOK_SECRET;
    if (!webhookSecret || webhookSecret.trim().length === 0) {
      throw new AppError('Razorpay webhook secret is not configured on the server', 503);
    }

    if (!signatureHeader) {
      throw new AppError('Missing X-Razorpay-Signature header', 400);
    }

    // Verify webhook HMAC-SHA256 signature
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
      throw new AppError('Invalid webhook signature verification failed', 400, 'INVALID_WEBHOOK_SIGNATURE');
    }

    const event = JSON.parse(rawBody) as {
      event: string;
      payload?: {
        payment?: { entity?: Record<string, any> };
        order?: { entity?: Record<string, any> };
      };
    };

    // Log the incoming webhook event
    await this.firestore.setDocument(`subscription_audit_logs/webhook_${Date.now()}`, {
      action: `WEBHOOK_EVENT_${event.event.toUpperCase().replace(/\./g, '_')}`,
      event: event.event,
      timestamp: nowIso(),
    });

    if (event.event === 'payment.captured' || event.event === 'order.paid') {
      const paymentEntity = event.payload?.payment?.entity;
      const orderEntity = event.payload?.order?.entity;

      const paymentId = paymentEntity?.id;
      const orderId = paymentEntity?.order_id || orderEntity?.id;
      const instituteId = paymentEntity?.notes?.instituteId || orderEntity?.notes?.instituteId;
      const planId = paymentEntity?.notes?.planId || orderEntity?.notes?.planId || '';

      if (paymentId && orderId && instituteId) {
        // Use same idempotency key derivation as verifyPayment: pay_${paymentId}_${orderId}
        const idempotencyKey = `pay_${paymentId}_${orderId}`;
        const idempotencyDocPath = `subscription_idempotency/${instituteId}_${idempotencyKey}`;

        // Check idempotency cache first (converges with client verifyPayment)
        const cachedIdempotency = await this.firestore.getDocument<{
          result: Record<string, unknown>;
          paymentId: string;
          orderId: string;
          instituteId: string;
          planId: string;
          amount: number;
          currency: string;
          createdAt: string;
        }>(idempotencyDocPath);

        if (cachedIdempotency?.result) {
          // Already processed via client or previous webhook - return success
          return { success: true, event: event.event, received: true, idempotentReplay: true };
        }

        const existingPayment = await this.firestore.getDocument(`subscription_payments/${paymentId}`);
        if (!existingPayment) {
          const plans = await this.getAllPlans();
          const plan = findPlanById(plans, planId, {
            allowInactiveOrArchived: true,
            fallbackFirst: true,
          });
          if (!plan) {
            throw new AppError(`Unable to resolve plan '${planId}' for webhook`, 400, 'INVALID_PLAN_ID');
          }
          const orderDoc = await this.firestore.getDocument<{
            isAnnual?: boolean;
            amount?: number;
            currency?: string;
          }>(`institutes/${instituteId}/subscription_orders/${orderId}`);
          const isAnnualOrder =
            Boolean(orderDoc?.isAnnual) ||
            paymentEntity?.notes?.isAnnual === 'true' ||
            orderEntity?.notes?.isAnnual === 'true';
          const effectivePrice = orderDoc?.amount ??
            (typeof paymentEntity?.amount === 'number' && paymentEntity.amount > 0
              ? Math.round(paymentEntity.amount / 100)
              : (isAnnualOrder ? (plan.annualPrice || plan.price * 12) : plan.price));
          const currency = (orderDoc?.currency || paymentEntity?.currency || plan.currency || 'INR').toUpperCase();
          const durationDays = isAnnualOrder ? 365 : (plan.durationDays || 30);

          const startAt = nowUtc();
          const endAt = addDays(startAt, durationDays);
          const subscriptionId = `sub_${instituteId}_${Date.now()}`;
          const licenseKey = `LIC-PAID-${plan.id.toUpperCase()}-${Date.now().toString().slice(-6)}`;

          const result = {
            success: true,
            configured: true,
            subscriptionId,
            licenseKey,
            planId: plan.id,
            status: 'active',
            validUntil: endAt.toISOString(),
          };

          await this.firestore.commitBatchWrites([
            {
              currentDocument: { exists: false },
              update: {
                name: `subscription_payments/${paymentId}`,
                fields: {
                  paymentId,
                  instituteId,
                  orderId,
                  planId: plan.id,
                  planVersion: plan.version,
                  amount: effectivePrice,
                  isAnnual: isAnnualOrder,
                  currency,
                  status: 'captured',
                  subscriptionId,
                  source: 'webhook',
                  verifiedAt: nowIso(),
                  createdAt: nowIso(),
                },
              },
            },
            {
              update: {
                name: `subscriptions/${subscriptionId}`,
                fields: {
                  subscriptionId,
                  instituteId,
                  planId: plan.id,
                  planVersion: plan.version,
                  planName: plan.name,
                  planSnapshot: plan,
                  amount: effectivePrice,
                  isAnnual: isAnnualOrder,
                  currency,
                  currencySymbol: plan.currencySymbol,
                  status: 'active',
                  startAt: startAt.toISOString(),
                  endAt: endAt.toISOString(),
                  source: 'razorpay_webhook',
                  paymentId,
                  licenseKey,
                  createdBy: instituteId,
                  createdAt: nowIso(),
                  updatedAt: nowIso(),
                },
              },
            },
            {
              update: {
                name: `institutes/${instituteId}`,
                fields: {
                  subscriptionStatus: 'active',
                  activeSubscriptionId: subscriptionId,
                  planTier: plan.id,
                  licenseKey,
                  updatedAt: nowIso(),
                },
                updateMask: [
                  'subscriptionStatus',
                  'activeSubscriptionId',
                  'planTier',
                  'licenseKey',
                  'updatedAt',
                ],
              },
            },
            {
              update: {
                name: `institutes/${instituteId}/license/current`,
                fields: {
                  licenseKey,
                  planId: plan.id,
                  status: 'active',
                  isTrial: false,
                  paymentId,
                  activatedAt: startAt.toISOString(),
                  validUntil: endAt.toISOString(),
                  updatedAt: nowIso(),
                },
                updateMask: [
                  'licenseKey',
                  'planId',
                  'status',
                  'isTrial',
                  'paymentId',
                  'activatedAt',
                  'validUntil',
                  'updatedAt',
                ],
              },
            },
            {
              update: {
                name: `subscription_audit_logs/log_${Date.now()}`,
                fields: {
                  action: 'PAYMENT_VERIFIED_SUBSCRIPTION_ACTIVATED',
                  instituteId,
                  performedBy: 'webhook',
                  oldValue: 'pending_or_trial',
                  newValue: `active_${plan.id}`,
                  reason: `Razorpay webhook payment captured: ${paymentId}`,
                  timestamp: nowIso(),
                },
              },
            },
            {
              update: {
                name: idempotencyDocPath,
                fields: {
                  result,
                  paymentId,
                  orderId,
                  instituteId,
                  planId: plan.id,
                  amount: effectivePrice,
                  currency,
                  createdAt: nowIso(),
                  expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(), // 24-hour TTL
                },
              },
            },
          ]);
        }
      }
    }

    return { success: true, event: event.event, received: true };
  }
}
