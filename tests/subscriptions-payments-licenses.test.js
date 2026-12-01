import test from 'node:test';
import assert from 'node:assert/strict';
import { AdminService, handleAdminRevalidateLicense } from '../worker.js';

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

