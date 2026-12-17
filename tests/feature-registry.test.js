import test from 'node:test';
import assert from 'node:assert/strict';
import worker, {
  SCREEN_KEYS,
  FEATURE_KEYS,
  SUBSCRIPTION_PLANS,
  CANONICAL_FEATURES,
  resolveEffectiveEntitlements,
  isKnownFeatureId,
  updateGlobalFeatureOverrides,
  handleAdminUpdateFeatures,
  handleAdminUpdateInstituteRestrictions,
  normalizePlanDef,
} from '../worker.js';

test('Canonical registry covers all 11 SCREEN_KEYS and 12 FEATURE_KEYS with complete metadata', () => {
  const ids = new Set(CANONICAL_FEATURES.map((f) => f.feature_id));
  for (const s of SCREEN_KEYS) assert.equal(ids.has(s), true, `Missing screen ${s}`);
  for (const f of FEATURE_KEYS) assert.equal(ids.has(f), true, `Missing feature ${f}`);
  assert.equal(isKnownFeatureId('students'), true);
  assert.equal(isKnownFeatureId('cloudSync'), true);
  assert.equal(isKnownFeatureId('unknown_x'), false);

  for (const def of CANONICAL_FEATURES) {
    assert.ok(def.feature_id);
    assert.ok(def.feature_name);
    assert.ok(def.category);
    assert.ok(def.feature_type === 'screen' || def.feature_type === 'feature');
    assert.ok(Array.isArray(def.supported_actions) && def.supported_actions.length > 0);
    assert.equal(typeof def.enabled, 'boolean');
    assert.ok(def.minimum_app_version);
  }
});

test('Legacy plan compatibility: normalizePlanDef preserves core99 and smart199 permissions', () => {
  const legacyCore = normalizePlanDef({ id: 'core99', name: 'Core Plan', price: 99 });
  assert.equal(legacyCore.screenPermissions.students, 'full');
  assert.equal(legacyCore.screenPermissions.academics, 'locked');
  assert.equal(legacyCore.featurePermissions.cloudSync, 'full');
  assert.equal(legacyCore.featurePermissions.homework, 'locked');

  const legacySmart = normalizePlanDef({ id: 'smart199', name: 'Smart Plan', price: 199 });
  assert.equal(legacySmart.screenPermissions.academics, 'full');
  assert.equal(legacySmart.featurePermissions.homework, 'full');
});

test('Entitlement precedence: app version, global disablement, plan, and institute restriction override', () => {
  const smartPlan = SUBSCRIPTION_PLANS.find((p) => p.id === 'smart199');
  const registry = CANONICAL_FEATURES.map((f) => {
    if (f.feature_id === 'notices') return { ...f, enabled: false };
    if (f.feature_id === 'reports') return { ...f, minimum_app_version: '2.0.0' };
    return { ...f };
  });

  const { effectiveEntitlements, effectiveScreens, effectiveFeatures } =
    resolveEffectiveEntitlements({
      registry,
      screenPermissions: smartPlan.screenPermissions,
      featurePermissions: smartPlan.featurePermissions,
      quotas: smartPlan.quotas,
      instituteRestrictions: {
        homework: { restricted: true, reason: 'policy_hold' },
      },
      appVersion: '1.0.0',
      isSubscriptionValid: true,
    });

  // 1. App version mismatch locks reports
  assert.equal(effectiveEntitlements.reports.effective_access, 'locked');
  assert.equal(effectiveEntitlements.reports.restriction_reason, 'app_update_required');
  assert.equal(effectiveScreens.reports, 'locked');

  // 2. Global disablement locks notices
  assert.equal(effectiveEntitlements.notices.globally_enabled, false);
  assert.equal(effectiveEntitlements.notices.effective_access, 'locked');
  assert.equal(effectiveEntitlements.notices.restriction_reason, 'globally_disabled');
  assert.equal(effectiveScreens.notices, 'locked');

  // 4. Institute restriction overrides Smart plan access for homework
  assert.equal(effectiveEntitlements.homework.plan_allowed, 'full');
  assert.equal(effectiveEntitlements.homework.institute_restricted, true);
  assert.equal(effectiveEntitlements.homework.effective_access, 'locked');
  assert.equal(effectiveEntitlements.homework.restriction_reason, 'policy_hold');
  assert.deepEqual(effectiveEntitlements.homework.allowed_actions, []);
  assert.equal(effectiveFeatures.homework, 'locked');

  // Allowed feature keeps full actions & quota
  assert.equal(effectiveEntitlements.students.effective_access, 'full');
  assert.equal(effectiveEntitlements.students.quota.unlimited, true);
});

test('Public GET /subscription/features returns canonical registry & always-accessible routes', async () => {
  const res = await worker.fetch(
    new Request('https://api.test/subscription/features'),
    { FIREBASE_PROJECT_ID: 'demo', ENVIRONMENT: 'test' },
    {}
  );
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.success, true);
  assert.ok(Array.isArray(body.features) && body.features.length === 23);
  assert.deepEqual(body.alwaysAccessibleRoutes, ['/profile', '/subscription']);
});

test('Phase 3 validation & audit: rejects unknown IDs, invalid versions, unsupported actions, missing reason, and restores without exceeding plan', async () => {
  const docs = new Map([
    ['institutes/inst-1', { name: 'Alpha', planTier: 'core99', subscriptionStatus: 'active' }],
  ]);
  const audits = [];
  const mockFs = {
    async getDocument(path) {
      return docs.get(path) ?? null;
    },
    async setDocument(path, data) {
      const prev = docs.get(path) || {};
      docs.set(path, { ...prev, ...data });
    },
    async createDocument(col, id, data) {
      audits.push({ col, id, data });
    },
  };
  const adminEnv = {
    FIREBASE_PROJECT_ID: 'demo',
    ENVIRONMENT: 'test',
    ADMIN_API_KEY: 'secret-admin-key',
    ADMIN_ID: 'super-1',
  };

  // 1. Reject unknown feature ID
  await assert.rejects(
    () => updateGlobalFeatureOverrides(mockFs, { fake_feature: { enabled: false } }, 'super-1'),
    /Unknown feature ID/
  );

  // 2. Reject invalid semver
  await assert.rejects(
    () => updateGlobalFeatureOverrides(mockFs, { students: { minimum_app_version: 'v1.bad' } }, 'super-1'),
    /Invalid minimum_app_version/
  );

  // 3. Reject unsupported action & immutable route_key
  await assert.rejects(
    () => updateGlobalFeatureOverrides(mockFs, { students: { supported_actions: ['nuke'] } }, 'super-1'),
    /Unsupported action/
  );
  await assert.rejects(
    () => updateGlobalFeatureOverrides(mockFs, { students: { route_key: '/evil' } }, 'super-1'),
    /immutable/
  );

  // 4. Valid global disable creates audit record with previousValue & newValue
  const updRes = await handleAdminUpdateFeatures(
    new Request('https://api.test/admin/features', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Admin-Api-Key': 'secret-admin-key' },
      body: JSON.stringify({
        features: { notices: { enabled: false, minimum_app_version: '1.2.0' } },
      }),
    }),
    adminEnv,
    mockFs
  );
  assert.equal(updRes.status, 200);
  assert.equal(audits.length, 1);
  assert.equal(audits[0].data.action, 'GLOBAL_FEATURES_UPDATED');
  assert.equal(audits[0].data.newValue.notices.enabled, false);

  // 5. Institute restriction rejects unknown ID and missing reason
  await assert.rejects(
    () =>
      handleAdminUpdateInstituteRestrictions(
        new Request('https://api.test/admin/institutes/restrictions', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-Admin-Api-Key': 'secret-admin-key' },
          body: JSON.stringify({
            instituteId: 'inst-1',
            restrictedFeatures: { unknown_x: { restricted: true, reason: 'test' } },
          }),
        }),
        adminEnv,
        mockFs
      ),
    /Unknown feature ID/
  );
  await assert.rejects(
    () =>
      handleAdminUpdateInstituteRestrictions(
        new Request('https://api.test/admin/institutes/restrictions', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-Admin-Api-Key': 'secret-admin-key' },
          body: JSON.stringify({
            instituteId: 'inst-1',
            restrictedFeatures: { students: { restricted: true, reason: '   ' } },
          }),
        }),
        adminEnv,
        mockFs
      ),
    /reason is required/
  );

  // 6. Valid restriction & restore preserves Core plan limits (academics stays locked)
  const restRes = await handleAdminUpdateInstituteRestrictions(
    new Request('https://api.test/admin/institutes/restrictions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Admin-Api-Key': 'secret-admin-key' },
      body: JSON.stringify({
        instituteId: 'inst-1',
        restrictedFeatures: {
          students: { restricted: true, reason: 'Compliance hold' },
          academics: { restricted: true, reason: 'Manual lock' },
        },
      }),
    }),
    adminEnv,
    mockFs
  );
  assert.equal(restRes.status, 200);
  assert.equal(audits.length, 2);
  assert.equal(audits[1].data.action, 'INSTITUTE_RESTRICTIONS_UPDATED');

  // Restore academics -> removes manual restriction, but core99 still locks academics
  await handleAdminUpdateInstituteRestrictions(
    new Request('https://api.test/admin/institutes/restrictions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Admin-Api-Key': 'secret-admin-key' },
      body: JSON.stringify({
        instituteId: 'inst-1',
        restrictedFeatures: { students: { restricted: true, reason: 'Compliance hold' } },
      }),
    }),
    adminEnv,
    mockFs
  );
  const corePlan = SUBSCRIPTION_PLANS.find((p) => p.id === 'core99');
  const { effectiveEntitlements } = resolveEffectiveEntitlements({
    registry: CANONICAL_FEATURES.map((f) => ({ ...f })),
    screenPermissions: corePlan.screenPermissions,
    featurePermissions: corePlan.featurePermissions,
    quotas: corePlan.quotas,
    instituteRestrictions: docs.get('institutes/inst-1').restrictedFeatures,
    isSubscriptionValid: true,
  });
  assert.equal(effectiveEntitlements.students.effective_access, 'locked');
  assert.equal(effectiveEntitlements.students.restriction_reason, 'Compliance hold');
  assert.equal(effectiveEntitlements.academics.institute_restricted, false);
  assert.equal(effectiveEntitlements.academics.effective_access, 'locked');

  // 7. Merge mode preserves existing restrictions while toggling individual features
  const mergeAddRes = await handleAdminUpdateInstituteRestrictions(
    new Request('https://api.test/admin/institutes/restrictions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Admin-Api-Key': 'secret-admin-key' },
      body: JSON.stringify({
        instituteId: 'inst-1',
        merge: true,
        restrictedFeatures: {
          batches: { restricted: true, reason: 'Manual lock batches' },
        },
      }),
    }),
    adminEnv,
    mockFs
  );
  assert.equal(mergeAddRes.status, 200);
  assert.equal(docs.get('institutes/inst-1').restrictedFeatures.students.restricted, true);
  assert.equal(docs.get('institutes/inst-1').restrictedFeatures.batches.restricted, true);

  const mergeRestoreRes = await handleAdminUpdateInstituteRestrictions(
    new Request('https://api.test/admin/institutes/restrictions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Admin-Api-Key': 'secret-admin-key' },
      body: JSON.stringify({
        instituteId: 'inst-1',
        merge: true,
        restrictedFeatures: {
          students: { restricted: false, reason: 'Re-enabled' },
        },
      }),
    }),
    adminEnv,
    mockFs
  );
  assert.equal(mergeRestoreRes.status, 200);
  assert.equal(docs.get('institutes/inst-1').restrictedFeatures.students, undefined);
  assert.equal(docs.get('institutes/inst-1').restrictedFeatures.batches.restricted, true);
});
