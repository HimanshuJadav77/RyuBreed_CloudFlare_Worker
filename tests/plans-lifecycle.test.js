import test from 'node:test';
import assert from 'node:assert/strict';
import {
  SUBSCRIPTION_PLANS,
  SubscriptionService,
  sanitizePlanPayload,
  createDynamicPlan,
  updateDynamicPlan,
  setDynamicPlanStatus,
  deleteOrArchiveDynamicPlan,
} from '../worker.js';

function createPlanMockFs(initialDocs = {}) {
  const docs = new Map(Object.entries(initialDocs));
  return {
    docs,
    async getDocument(path) {
      return docs.get(path) ?? null;
    },
    async setDocument(path, data) {
      docs.set(path, data);
    },
    async runQuery(collection) {
      const results = [];
      for (const [key, val] of docs.entries()) {
        if (key.startsWith(`${collection}/`)) {
          results.push({ _id: key.slice(collection.length + 1), ...val });
        }
      }
      return results;
    },
  };
}

test('Phase 5: sanitizePlanPayload rejects unknown screen/feature keys, invalid quotas, and arbitrary routes', () => {
  assert.throws(
    () =>
      sanitizePlanPayload({
        id: 'bad_screen',
        name: 'Bad',
        price: 99,
        screenPermissions: { evilScreen: 'full' },
      }),
    /Unknown screen permission key/
  );
  assert.throws(
    () =>
      sanitizePlanPayload({
        id: 'bad_feat',
        name: 'Bad',
        price: 99,
        featurePermissions: { unknownFeat: 'full' },
      }),
    /Unknown feature permission key/
  );
  assert.throws(
    () =>
      sanitizePlanPayload({
        id: 'bad_quota',
        name: 'Bad',
        price: 99,
        quotas: { maxStudents: -5 },
      }),
    /Invalid quota value/
  );
  assert.throws(
    () =>
      sanitizePlanPayload({
        id: 'bad_route',
        name: 'Bad',
        price: 99,
        routes: ['/hack'],
      }),
    /Arbitrary routes/
  );
});

test('Phase 5: create, edit (versioning + audit), duplicate rejection, toggle status, and archive', async () => {
  const fs = createPlanMockFs();

  const { plan: created, catalog: c1 } = await createDynamicPlan(
    fs,
    {
      id: 'growth_pro',
      name: 'Growth Pro',
      price: 149,
      annualPrice: 1490,
      quotas: { maxStudents: 500, maxBatches: -1, maxStaff: 10, dailyBackupRestoreLimit: 3 },
      screenPermissions: { academics: 'read_only' },
      featurePermissions: { homework: 'locked' },
    },
    'super-1'
  );
  assert.equal(created.version, 1);
  assert.equal(created.quotas.maxStudents, 500);
  assert.equal(created.quotas.maxBatches, -1);
  assert.equal(created.screenPermissions.academics, 'read_only');
  assert.equal(created.featurePermissions.homework, 'locked');
  assert.ok(c1.plansVersion >= 2);

  // Duplicate ID rejected
  await assert.rejects(
    () => createDynamicPlan(fs, { id: 'growth_pro', name: 'Dup', price: 100 }, 'super-1'),
    /already exists/
  );

  // Edit bumps version and records audit
  const { plan: updated } = await updateDynamicPlan(
    fs,
    'growth_pro',
    { price: 179, screenPermissions: { academics: 'full' } },
    'super-1'
  );
  assert.equal(updated.version, 2);
  assert.equal(updated.price, 179);
  assert.equal(updated.screenPermissions.academics, 'full');

  // Deactivate & archive
  const { plan: deactivated } = await setDynamicPlanStatus(fs, 'growth_pro', { isActive: false }, 'super-1');
  assert.equal(deactivated.isActive, false);

  const { action } = await deleteOrArchiveDynamicPlan(fs, 'growth_pro', 'super-1', { archiveOnly: true });
  assert.equal(action, 'archived');

  const audits = await fs.runQuery('subscription_audit_logs');
  assert.ok(audits.length >= 4);
});

test('Phase 5: existing subscriber planSnapshot preserves purchased entitlements across catalog edits', async () => {
  const v1Smart = SUBSCRIPTION_PLANS.find((p) => p.id === 'smart199');
  const futureDate = new Date(Date.now() + 86400000 * 20).toISOString();

  const fs = createPlanMockFs({
    'institutes/inst_snap': {
      id: 'inst_snap',
      name: 'Snapshot Institute',
      subscriptionStatus: 'active',
      activeSubscriptionId: 'sub_snap_1',
      planTier: 'smart199',
    },
    'subscriptions/sub_snap_1': {
      instituteId: 'inst_snap',
      planId: 'smart199',
      status: 'active',
      startAt: new Date().toISOString(),
      endAt: futureDate,
      planSnapshot: v1Smart,
    },
  });

  // Admin later edits smart199 in catalog to lock homework & reports screen & raise price
  await updateDynamicPlan(
    fs,
    'smart199',
    {
      price: 299,
      screenPermissions: { ...v1Smart.screenPermissions, reports: 'locked' },
      featurePermissions: { ...v1Smart.featurePermissions, homework: 'locked' },
    },
    'super-1'
  );

  const service = new SubscriptionService(fs, { FIREBASE_PROJECT_ID: 'demo', ENVIRONMENT: 'test' });
  const status = await service.getSubscriptionStatus('inst_snap');

  // Existing subscriber retains purchased v1 pricing & feature terms (price 199, homework full)
  // while live catalog screenPermissions updates take effect immediately.
  assert.equal(status.price, 199);
  assert.equal(status.featurePermissions.homework, 'full');
  assert.equal(status.screenPermissions.reports, 'locked');
});

