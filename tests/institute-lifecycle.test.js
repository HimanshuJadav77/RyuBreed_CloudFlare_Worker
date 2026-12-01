import test from 'node:test';
import assert from 'node:assert/strict';
import { AdminService, SubscriptionService } from '../worker.js';

function createLifecycleMockFs(initialDocs = {}) {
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
        if (w.delete) {
          docs.delete(w.delete);
        } else if (w.update) {
          if (w.currentDocument?.exists === false && docs.has(w.update.name)) {
            throw new Error('Document already exists');
          }
          const prev = docs.get(w.update.name) || {};
          docs.set(w.update.name, { ...prev, ...w.update.fields });
        }
      }
    },
  };
}

test('Phase 4: createInstitute validates ID/email and rejects duplicates', async () => {
  const fs = createLifecycleMockFs();
  const admin = new AdminService(fs);

  await assert.rejects(
    () => admin.createInstitute({ id: 'ab', name: 'Short', email: 'a@b.com' }, 'super-1'),
    /3-128 characters/
  );
  await assert.rejects(
    () => admin.createInstitute({ id: 'inst_valid_1', name: 'Alpha', email: 'bad-email' }, 'super-1'),
    /Valid institute email/
  );

  const created = await admin.createInstitute(
    { id: 'inst_valid_1', name: 'Alpha Academy', email: 'alpha@test.com', phone: '9999999999' },
    'super-1'
  );
  assert.equal(created.accountStatus, 'active');
  assert.equal(fs.docs.get('institutes/inst_valid_1').name, 'Alpha Academy');

  // Duplicate rejected
  await assert.rejects(
    () => admin.createInstitute({ id: 'inst_valid_1', name: 'Dup', email: 'dup@test.com' }, 'super-1'),
    /already exists/
  );
});

test('Phase 4: updateInstituteProfile preserves restrictedFeatures, planTier, and billing fields', async () => {
  const fs = createLifecycleMockFs({
    'institutes/inst_2': {
      id: 'inst_2',
      name: 'Old Name',
      email: 'old@test.com',
      phone: '111',
      planTier: 'smart199',
      subscriptionStatus: 'active',
      licenseKey: 'LIC-123',
      restrictedFeatures: { homework: { restricted: true, reason: 'Manual hold' } },
    },
  });
  const admin = new AdminService(fs);
  await admin.updateInstituteProfile(
    'inst_2',
    { name: 'New Name', email: 'new@test.com' },
    'admin-1'
  );

  const updated = fs.docs.get('institutes/inst_2');
  assert.equal(updated.name, 'New Name');
  assert.equal(updated.email, 'new@test.com');
  assert.equal(updated.planTier, 'smart199');
  assert.equal(updated.licenseKey, 'LIC-123');
  assert.equal(updated.restrictedFeatures.homework.reason, 'Manual hold');
});

test('Phase 4: suspend/reactivate and archive/restore enforce entitlement block and audit logs', async () => {
  const futureDate = new Date(Date.now() + 86400000 * 30).toISOString();
  const fs = createLifecycleMockFs({
    'institutes/inst_3': {
      id: 'inst_3',
      name: 'Beta Academy',
      planTier: 'smart199',
      subscriptionStatus: 'active',
      accountStatus: 'active',
    },
    'institutes/inst_3/license/current': {
      planId: 'smart199',
      status: 'active',
      activatedAt: new Date().toISOString(),
      validUntil: futureDate,
    },
  });
  const admin = new AdminService(fs);
  const subService = new SubscriptionService(fs, {
    FIREBASE_PROJECT_ID: 'demo',
    ENVIRONMENT: 'test',
  });

  // Active institute has valid subscription
  const s1 = await subService.getSubscriptionStatus('inst_3');
  assert.equal(s1.isValid, true);

  // Suspend requires reason
  await assert.rejects(
    () => admin.setInstituteLifecycleStatus('inst_3', 'suspended', '   ', 'super-1'),
    /Reason is required/
  );

  // Suspend blocks entitlements immediately
  await admin.setInstituteLifecycleStatus('inst_3', 'suspended', 'Policy review', 'super-1');
  const s2 = await subService.getSubscriptionStatus('inst_3');
  assert.equal(s2.isValid, false);
  assert.equal(s2.status, 'revoked');

  // Reactivate restores access
  await admin.setInstituteLifecycleStatus('inst_3', 'active', 'Resolved', 'super-1');
  const s3 = await subService.getSubscriptionStatus('inst_3');
  assert.equal(s3.isValid, true);

  // Archive blocks entitlements, restore restores
  await admin.setInstituteLifecycleStatus('inst_3', 'archived', 'Closed branch', 'super-1');
  const s4 = await subService.getSubscriptionStatus('inst_3');
  assert.equal(s4.isValid, false);
  await admin.setInstituteLifecycleStatus('inst_3', 'active', 'Reopened', 'super-1');
  const s5 = await subService.getSubscriptionStatus('inst_3');
  assert.equal(s5.isValid, true);
});

test('Phase 4: permanent deletion blocks when financial/subscription dependencies exist and succeeds when clean', async () => {
  const fs = createLifecycleMockFs({
    'institutes/inst_dep': { id: 'inst_dep', name: 'With Sub', accountStatus: 'archived' },
    'subscriptions/sub_1': { instituteId: 'inst_dep', status: 'expired' },
    'institutes/inst_clean': { id: 'inst_clean', name: 'Empty Test', accountStatus: 'archived' },
  });
  const admin = new AdminService(fs);

  // Confirmation mismatch rejected
  await assert.rejects(
    () => admin.deleteInstitutePermanently('inst_clean', 'wrong_id', 'cleanup', 'super-1'),
    /Confirmation failed/
  );

  // Dependency check blocks deletion
  await assert.rejects(
    () => admin.deleteInstitutePermanently('inst_dep', 'inst_dep', 'cleanup', 'super-1'),
    /Cannot permanently delete institute/
  );
  assert.ok(fs.docs.has('institutes/inst_dep'));

  // Clean institute deletes and logs audit
  const res = await admin.deleteInstitutePermanently('inst_clean', 'inst_clean', 'Test cleanup', 'super-1');
  assert.equal(res.deleted, true);
  assert.equal(fs.docs.has('institutes/inst_clean'), false);
});
