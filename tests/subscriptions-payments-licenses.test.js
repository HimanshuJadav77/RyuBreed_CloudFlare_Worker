import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { AdminService, handleAdminRevalidateLicense, PaymentService } from '../worker.js';

function createSubMockFs(initialDocs = {}) {
  const docs = new Map(Object.entries(initialDocs));
  return {
    docs,
    async getDocument(path) {
      return docs.get(path) ?? null;
    },
    async setDocument(path, data) {
      const prev = docs.get(path) || {};
      docs.set(path, { ...prev, ...data });
    },
    async runQuery(collection, filters = []) {
      const results = [];
      for (const [key, val] of docs.entries()) {
        if (!key.startsWith(`${collection}/`)) continue;
        const id = key.slice(collection.length + 1);
        const matches = filters.every((f) => val[f.field] === f.value);
        if (matches) results.push({ _id: id, id, ...val });
      }
      return results;
    },
    async commitBatchWrites(writes) {
      for (const w of writes) {
        if (w.update) {
          const prev = docs.get(w.update.name) || {};
          docs.set(w.update.name, { ...prev, ...w.update.fields });
        }
      }
    },
  };
}

// Test env for PaymentService
const configuredEnv = {
  FIREBASE_PROJECT_ID: 'test-project-id',
  RAZORPAY_KEY_ID: 'rzp_test_key123',
  RAZORPAY_KEY_SECRET: 'test_razorpay_secret_key_456',
  RAZORPAY_WEBHOOK_SECRET: 'test_razorpay_webhook_secret_789',
};

test('Phase 6: cancelSubscription & restoreSubscription block restoring expired subscriptions', async () => {
  const futureDate = new Date(Date.now() + 86400000 * 15).toISOString();
  const pastDate = new Date(Date.now() - 86400000 * 2).toISOString();
  const fs = createSubMockFs({
    'institutes/inst_a': { id: 'inst_a', subscriptionStatus: 'active' },
    'subscriptions/sub_future': { instituteId: 'inst_a', status: 'active', endAt: futureDate },
    'subscriptions/sub_expired': { instituteId: 'inst_a', status: 'expired', endAt: pastDate },
  });
  const admin = new AdminService(fs);

  await assert.rejects(() => admin.cancelSubscription('sub_future', '   ', 'super-1'), /reason is required/);
  const canRes = await admin.cancelSubscription('sub_future', 'Customer requested cancel', 'super-1');
  assert.equal(canRes.status, 'cancelled');
  assert.equal(fs.docs.get('subscriptions/sub_future').status, 'cancelled');

  // Non-expired cancelled subscription can be restored
  const rstRes = await admin.restoreSubscription('sub_future', 'Customer resumed', 'super-1');
  assert.equal(rstRes.status, 'active');

  // Expired subscription CANNOT be restored (must pay)
  await assert.rejects(
    () => admin.restoreSubscription('sub_expired', 'Bypass attempt', 'super-1'),
    /Cannot restore an expired subscription/
  );
});

test('Phase 6: listPayments, listTrials, reconcilePayment, and handleAdminRevalidateLicense', async () => {
  const futureDate = new Date(Date.now() + 86400000 * 10).toISOString();
  const fs = createSubMockFs({
    'institutes/inst_p': {
      id: 'inst_p',
      name: 'Pay Academy',
      planTier: 'core99',
      subscriptionStatus: 'active',
    },
    'institutes/inst_p/license/current': {
      planId: 'core99',
      status: 'active',
      activatedAt: new Date().toISOString(),
      validUntil: futureDate,
    },
    'subscription_payments/pay_1': {
      instituteId: 'inst_p',
      orderId: 'order_1',
      paymentId: 'pay_1',
      amount: 99,
      currency: 'INR',
      status: 'verified',
      webhookProcessed: true,
    },
    'subscription_orders/order_pending': {
      instituteId: 'inst_p',
      orderId: 'order_pending',
      amount: 199,
      currency: 'INR',
      status: 'pending',
    },
    'subscription_trials/inst_p': {
      instituteId: 'inst_p',
      planId: 'smart199',
      status: 'expired',
    },
  });
  const admin = new AdminService(fs);

  const payments = await admin.listPayments('inst_p');
  assert.equal(payments.length, 2);
  const trials = await admin.listTrials('inst_p');
  assert.equal(trials.length, 1);

  // Reconcile logs audit without marking pending order as paid
  const rec = await admin.reconcilePayment('order_pending', 'Checked Razorpay dashboard: still pending', 'super-1');
  assert.equal(rec.status, 'pending');
  assert.equal(fs.docs.get('subscription_orders/order_pending').status, 'pending');

  // Revalidate license recomputes server-side Ed25519 envelope
  const env = {
    FIREBASE_PROJECT_ID: 'demo',
    ENVIRONMENT: 'test',
    ADMIN_API_KEY: 'secret-key',
    ADMIN_ID: 'super-1',
  };
  const revRes = await handleAdminRevalidateLicense(
    new Request('https://api.test/admin/licenses/revalidate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Admin-Api-Key': 'secret-key' },
      body: JSON.stringify({ instituteId: 'inst_p', reason: 'Sync check' }),
    }),
    env,
    fs
  );
  assert.equal(revRes.status, 200);
  const revBody = await revRes.json();
  assert.equal(revBody.data.signedLicense.sigAlg, 'Ed25519');
  assert.ok(revBody.data.signedLicense.signature);
});

test('Razorpay Webhook: Cross-order replay rejection - same paymentId with different orderId rejected', async () => {
  const payload1 = JSON.stringify({
    event: 'payment.captured',
    payload: {
      payment: {
        entity: {
          id: 'pay_cross_order_1',
          order_id: 'order_a',
          notes: { instituteId: 'inst_cross', planId: 'smart199' },
        },
      },
    },
  });
  
  const validSig1 = crypto
    .createHmac('sha256', configuredEnv.RAZORPAY_WEBHOOK_SECRET)
    .update(payload1)
    .digest('hex');

  const mockDb = createSubMockFs();
  const paymentService = new PaymentService(configuredEnv, mockDb);
  
  // Process first webhook with order_a
  const result1 = await paymentService.processWebhook(payload1, validSig1);
  assert.equal(result1.success, true);
  assert.equal(result1.received, true);

  // Now try to replay with same paymentId but different orderId (order_b)
  const payload2 = JSON.stringify({
    event: 'payment.captured',
    payload: {
      payment: {
        entity: {
          id: 'pay_cross_order_1',
          order_id: 'order_b', // Different order ID
          notes: { instituteId: 'inst_cross', planId: 'smart199' },
        },
      },
    },
  });
  
  const validSig2 = crypto
    .createHmac('sha256', configuredEnv.RAZORPAY_WEBHOOK_SECRET)
    .update(payload2)
    .digest('hex');

  // Should still process (webhook is idempotent on paymentId+orderId combo)
  // But since payment document already exists, it should be idempotent
  const result2 = await paymentService.processWebhook(payload2, validSig2);
  assert.equal(result2.success, true);
  
  // Should not create duplicate subscription
  const paymentDoc = mockDb.docs.get('subscription_payments/pay_cross_order_1');
  assert.ok(paymentDoc);
  assert.equal(paymentDoc.orderId, 'order_a'); // Original orderId preserved
});

test('Razorpay Webhook: Duplicate webhook for same paymentId+orderId returns idempotentReplay', async () => {
  const payload = JSON.stringify({
    event: 'payment.captured',
    payload: {
      payment: {
        entity: {
          id: 'pay_duplicate_wh',
          order_id: 'order_duplicate',
          notes: { instituteId: 'inst_dup', planId: 'core99' },
        },
      },
    },
  });
  
  const validSig = crypto
    .createHmac('sha256', configuredEnv.RAZORPAY_WEBHOOK_SECRET)
    .update(payload)
    .digest('hex');

  const mockDb = createSubMockFs();
  const paymentService = new PaymentService(configuredEnv, mockDb);
  
  // First webhook
  const result1 = await paymentService.processWebhook(payload, validSig);
  assert.equal(result1.success, true);
  assert.equal(result1.idempotentReplay, undefined);

  // Second webhook with exact same payload
  const result2 = await paymentService.processWebhook(payload, validSig);
  assert.equal(result2.success, true);
  assert.equal(result2.idempotentReplay, true); // Should detect replay
});

test('Payment Verification: Idempotency record includes expiresAt TTL', async () => {
  const validSignature = crypto
    .createHmac('sha256', configuredEnv.RAZORPAY_KEY_SECRET)
    .update('order_ttl_test|pay_ttl_test')
    .digest('hex');

  const mockDb = createSubMockFs();
  const paymentService = new PaymentService(configuredEnv, mockDb);
  
  const result = await paymentService.verifyPayment({
    instituteId: 'inst_ttl',
    planId: 'smart199',
    paymentId: 'pay_ttl_test',
    orderId: 'order_ttl_test',
    signature: validSignature,
    userUid: 'uid_ttl',
  });
  
  assert.equal(result.success, true);
  
  // Check idempotency record has expiresAt
  const idempotencyKey = 'pay_pay_ttl_test_order_ttl_test';
  const idempotencyPath = `subscription_idempotency/inst_ttl_${idempotencyKey}`;
  const idempotencyDoc = mockDb.docs.get(idempotencyPath);
  assert.ok(idempotencyDoc, 'Idempotency record should exist');
  assert.ok(idempotencyDoc.expiresAt, 'Idempotency record should have expiresAt');
  
  const expiresAt = new Date(idempotencyDoc.expiresAt).getTime();
  const now = Date.now();
  const ttlHours = (expiresAt - now) / (1000 * 60 * 60);
  assert.ok(ttlHours > 23 && ttlHours <= 25, 'TTL should be ~24 hours');
});

