import test from 'node:test';
import assert from 'node:assert/strict';
import worker, {
  CANONICAL_FEATURES,
  SUBSCRIPTION_PLANS,
  resolveEffectiveEntitlements,
  resolveAppConfig,
  updateAppConfig,
  listAnnouncements,
  listActiveAnnouncementsForInstitute,
  previewAnnouncementAudience,
  processDueAnnouncements,
  saveAnnouncement,
  deleteAnnouncement,
} from '../worker.js';

function createMockFs(initialDocs = {}) {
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

const tick = () => new Promise((resolve) => setTimeout(resolve, 2));

test('Phase 7: temporary institute restriction expiry restores only manual restriction while preserving plan and global limits', () => {
  const plan = SUBSCRIPTION_PLANS.find((p) => p.id === 'core99');
  assert.ok(plan);
  const pastIso = new Date(Date.now() - 60 * 60 * 1000).toISOString();
  const futureIso = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();

  // Globally disable 'homework' to verify global limit is preserved even when manual restriction expires.
  const registry = CANONICAL_FEATURES.map((f) =>
    f.feature_id === 'homework' ? { ...f, status: 'disabled', enabled: false } : f
  );

  // 'fees' is 'full' in core99 and globally enabled; expired manual restriction should restore it.
  // 'attendance' is 'full' in core99 and globally enabled; active future manual restriction should keep it read_only.
  // 'homework' is globally disabled; expired manual restriction must NOT unlock it.
  const effective = resolveEffectiveEntitlements({
    registry,
    screenPermissions: { ...plan.screenPermissions },
    featurePermissions: { ...plan.featurePermissions },
    quotas: { ...plan.quotas },
    instituteRestrictions: {
      fees: {
        restricted: true,
        reason: 'Temporary review',
        expiresAt: pastIso,
        createdBy: 'super_1',
        createdAt: pastIso,
      },
      attendance: {
        restricted: true,
        reason: 'Active restriction',
        expiresAt: futureIso,
        createdBy: 'super_1',
        createdAt: pastIso,
      },
      homework: {
        restricted: true,
        reason: 'Expired manual lock',
        expiresAt: pastIso,
        createdBy: 'super_1',
        createdAt: pastIso,
      },
    },
    appVersion: '9.9.9',
    isSubscriptionValid: true,
  });

  assert.equal(effective.effectiveScreens.fees, 'full');
  assert.equal(effective.effectiveScreens.attendance, 'locked');
  assert.equal(effective.effectiveFeatures.homework, 'locked');
});

test('Phase 7: updateAppConfig validates keys/types/semver/URLs/ranges, preserves essentialMaintenanceRoutes, and logs audit', async () => {
  const fs = createMockFs();

  await assert.rejects(
    () => updateAppConfig(fs, { unknownSetting: true }, 'admin_1'),
    /Unknown or disallowed app configuration key/
  );
  await assert.rejects(
    () => updateAppConfig(fs, { essentialMaintenanceRoutes: ['/hacked'] }, 'admin_1'),
    /Unknown or disallowed app configuration key/
  );
  await assert.rejects(
    () => updateAppConfig(fs, { minimumSupportedAppVersion: '1.2' }, 'admin_1'),
    /semantic version X\.Y\.Z/
  );
  await assert.rejects(
    () => updateAppConfig(fs, { helpUrl: 'javascript:alert(1)' }, 'admin_1'),
    /valid http:\/\/ or https:\/\/ URL/
  );
  await assert.rejects(
    () => updateAppConfig(fs, { defaultDailyBackupLimit: 999 }, 'admin_1'),
    /between 0 and 100/
  );

  const updated = await updateAppConfig(
    fs,
    {
      minimumSupportedAppVersion: '2.1.0',
      maintenanceMode: true,
      maintenanceMessage: 'Scheduled maintenance <window>',
      helpUrl: 'https://help.ryubreed.com/docs',
      defaultDailyBackupLimit: 5,
    },
    'admin_1'
  );

  assert.equal(updated.minimumSupportedAppVersion, '2.1.0');
  assert.equal(updated.maintenanceMode, true);
  assert.equal(updated.maintenanceMessage, 'Scheduled maintenance <window>');
  assert.equal(updated.helpUrl, 'https://help.ryubreed.com/docs');
  assert.equal(updated.defaultDailyBackupLimit, 5);
  assert.ok(Array.isArray(updated.essentialMaintenanceRoutes));
  assert.ok(updated.essentialMaintenanceRoutes.includes('/profile'));
  assert.ok(updated.essentialMaintenanceRoutes.includes('/subscription'));

  const resolved = await resolveAppConfig(fs);
  assert.equal(resolved.minimumSupportedAppVersion, '2.1.0');
  assert.equal(resolved.maintenanceMode, true);

  const audits = await fs.runQuery('subscription_audit_logs');
  assert.equal(audits.some((a) => a.action === 'APP_CONFIG_UPDATED' && a.performedBy === 'admin_1'), true);
});

test('Phase 7: announcements enforce targeting, lifecycle filtering, HTML sanitization, in_app channel, and audit logs', async () => {
  const fs = createMockFs();
  const past = new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString();
  const future = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();

  const publishedAll = await saveAnnouncement(
    fs,
    {
      title: 'System <b>Update</b>',
      message: 'Maintenance <script>alert(1)</script> tonight.',
      status: 'published',
      targetType: 'all',
      startsAt: past,
      endsAt: future,
    },
    'admin_1'
  );
  assert.equal(publishedAll.deliveryChannel, 'in_app');
  assert.equal(publishedAll.title.includes('<'), false);
  assert.equal(publishedAll.message.includes('<'), false);

  await tick();
  await saveAnnouncement(
    fs,
    {
      title: 'Targeted Notice',
      message: 'Only for inst_A',
      status: 'published',
      targetType: 'selected',
      targetInstituteIds: ['inst_A'],
      startsAt: past,
      endsAt: future,
    },
    'admin_1'
  );

  await tick();
  await saveAnnouncement(
    fs,
    {
      title: 'Draft Notice',
      message: 'Not published yet',
      status: 'draft',
      targetType: 'all',
    },
    'admin_1'
  );

  await tick();
  await saveAnnouncement(
    fs,
    {
      title: 'Cancelled Notice',
      message: 'Cancelled',
      status: 'cancelled',
      targetType: 'all',
    },
    'admin_1'
  );

  await tick();
  await saveAnnouncement(
    fs,
    {
      title: 'Expired Notice',
      message: 'Already ended',
      status: 'published',
      targetType: 'all',
      startsAt: new Date(Date.now() - 4 * 60 * 60 * 1000).toISOString(),
      endsAt: past,
    },
    'admin_1'
  );

  const allAdmin = await listAnnouncements(fs, 20);
  assert.equal(allAdmin.length, 5);
  assert.equal(allAdmin.find((a) => a.title === 'Expired Notice')?.status, 'expired');

  const activeA = await listActiveAnnouncementsForInstitute(fs, 'inst_A');
  assert.equal(activeA.length, 2);
  assert.equal(activeA.every((a) => a.deliveryChannel === 'in_app'), true);

  const activeB = await listActiveAnnouncementsForInstitute(fs, 'inst_B');
  assert.equal(activeB.length, 1);
  assert.equal(activeB[0].title, 'System bUpdate/b');

  const audits = await fs.runQuery('subscription_audit_logs');
  assert.equal(audits.some((a) => a.action === 'ANNOUNCEMENT_PUBLISHED'), true);
  assert.equal(audits.some((a) => a.action === 'ANNOUNCEMENT_CANCELLED'), true);
});

test('Phase 7: GET /app/config returns validated config and active announcements list', async () => {
  const mockEnv = {
    FIREBASE_PROJECT_ID: 'test-project-id',
    FIREBASE_CLIENT_EMAIL: 'test@test-project-id.iam.gserviceaccount.com',
    FIREBASE_PRIVATE_KEY: '-----BEGIN PRIVATE KEY-----\nMIIEvgIBADANBgkqhkiG9w0BAQEFAASCBKgwggSkAgEAAoIBAQC...\n-----END PRIVATE KEY-----\n',
    PUBLIC_APP_ORIGIN: '*',
  };
  const req = new Request('https://api.ryubreed.com/app/config?instituteId=inst_1', {
    method: 'GET',
  });
  const res = await worker.fetch(req, mockEnv, {});
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.success, true);
  assert.equal(typeof body.config.minimumSupportedAppVersion, 'string');
  assert.equal(typeof body.config.maintenanceMode, 'boolean');
  assert.equal(Array.isArray(body.config.essentialMaintenanceRoutes), true);
  assert.equal(Array.isArray(body.announcements), true);
});

test('Dynamic Notifications: plan/trial/active/expired targeting, audience preview, dismissible, and deletion audit', async () => {
  const fs = createMockFs({
    'institutes/inst_core': { instituteId: 'inst_core', planTier: 'core99', activeSubscriptionId: 'sub_core' },
    'subscriptions/sub_core': { instituteId: 'inst_core', planId: 'core99', status: 'active' },
    'institutes/inst_trial': { instituteId: 'inst_trial', planTier: 'free', activeSubscriptionId: 'sub_trial' },
    'subscriptions/sub_trial': { instituteId: 'inst_trial', planId: 'smart199', status: 'trial' },
    'institutes/inst_revoked': { instituteId: 'inst_revoked', planTier: 'core99', activeSubscriptionId: 'sub_rev' },
    'subscriptions/sub_rev': { instituteId: 'inst_revoked', planId: 'core99', status: 'revoked' },
  });

  const planPreview = await previewAnnouncementAudience(fs, {
    targetType: 'plan',
    targetPlanIds: ['core99'],
  });
  assert.equal(planPreview.estimatedCount, 2);

  const trialPreview = await previewAnnouncementAudience(fs, { targetType: 'trial' });
  assert.equal(trialPreview.estimatedCount, 1);
  assert.deepEqual(trialPreview.matchedInstituteIds, ['inst_trial']);

  const savedPlanAnn = await saveAnnouncement(
    fs,
    {
      title: 'Core99 Notice',
      message: 'For core99 subscribers only',
      status: 'published',
      targetType: 'plan',
      targetPlanIds: ['core99'],
      dismissible: false,
    },
    'admin_1'
  );
  assert.equal(savedPlanAnn.dismissible, false);

  const coreList = await listActiveAnnouncementsForInstitute(fs, 'inst_core');
  assert.equal(coreList.length, 1);
  const trialList = await listActiveAnnouncementsForInstitute(fs, 'inst_trial');
  assert.equal(trialList.length, 0);

  await deleteAnnouncement(fs, savedPlanAnn.id, 'admin_1');
  const audits = await fs.runQuery('subscription_audit_logs');
  assert.equal(audits.some((a) => a.action === 'ANNOUNCEMENT_DELETED'), true);
});

test('Push notifications: expiring_soon audience, real FCM dispatch, and scheduled cron delivery', async () => {
  const { saveAnnouncement, processAnnouncementPushBatch, listActiveAnnouncementsForInstitute, previewAnnouncementAudience } = await import('../worker.js');

  const soon = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString();
  const later = new Date(Date.now() + 20 * 24 * 60 * 60 * 1000).toISOString();
  const fs = createMockFs({
    'institutes/inst_soon': {
      instituteId: 'inst_soon',
      name: 'Soon Institute',
      planTier: 'core99',
      subscriptionStatus: 'active',
      activeSubscriptionId: 'sub_soon',
      ownerUid: 'owner_soon',
    },
    'subscriptions/sub_soon': {
      instituteId: 'inst_soon',
      planId: 'core99',
      status: 'active',
      endAt: soon,
    },
    'institutes/inst_later': {
      instituteId: 'inst_later',
      name: 'Later Institute',
      planTier: 'smart199',
      subscriptionStatus: 'active',
      activeSubscriptionId: 'sub_later',
    },
    'subscriptions/sub_later': {
      instituteId: 'inst_later',
      planId: 'smart199',
      status: 'active',
      endAt: later,
    },
    'institutes/inst_trial_soon': {
      instituteId: 'inst_trial_soon',
      name: 'Trial Soon Institute',
      planTier: 'smart199',
      subscriptionStatus: 'trial',
      trialEndsAt: soon,
    },
    'institutes/inst_soon/settings/fcm': { fcmToken: 'token_soon' },
    'users/owner_soon': { fcmToken: 'token_owner' },
  });

  const preview = await previewAnnouncementAudience(fs, {
    targetType: 'expiring_soon',
    expiringWithinDays: 7,
    deliveryChannel: 'both',
  });
  assert.equal(preview.estimatedCount, 2);
  assert.deepEqual(preview.matchedInstituteIds.sort(), ['inst_soon', 'inst_trial_soon']);
  assert.equal(preview.deliveryChannel, 'both');

  const expiringAnnouncement = await saveAnnouncement(
    fs,
    {
      title: 'Renewal Reminder',
      message: 'Your plan expires soon.',
      status: 'published',
      targetType: 'expiring_soon',
      expiringWithinDays: 7,
      deliveryChannel: 'in_app',
    },
    'admin_1'
  );
  assert.equal(expiringAnnouncement.pushStatus, 'not_requested');

  const soonList = await listActiveAnnouncementsForInstitute(fs, 'inst_soon');
  assert.equal(soonList.length, 1);
  const laterList = await listActiveAnnouncementsForInstitute(fs, 'inst_later');
  assert.equal(laterList.length, 0);

  const sentPayloads = [];
  const send = async (_env, payload) => {
    sentPayloads.push(payload);
    return { token: payload.token, success: true };
  };
  const mockEnv = { FIREBASE_PROJECT_ID: 'test-project-id' };

  // saveAnnouncement enqueues the job; need to process queue to send
  const pushed = await saveAnnouncement(
    fs,
    {
      title: 'Push Notice',
      message: 'Real Android push body',
      status: 'published',
      targetType: 'selected',
      targetInstituteIds: ['inst_soon'],
      deliveryChannel: 'both',
    },
    'admin_1',
    mockEnv,
    { send }
  );

  assert.ok(['queued', 'sent'].includes(pushed.pushStatus));
  assert.equal(pushed.pushRecipients, 1);

  // Drain the queue completely
  let guard = 0;
  let processResult;
  do {
    guard++;
    processResult = await processAnnouncementPushBatch(mockEnv, fs, pushed.id, { send });
  } while (processResult.queue && !processResult.queue.done && guard < 20);

  assert.equal(processResult.announcement.pushStatus, 'sent');
  assert.equal(processResult.announcement.pushDeviceCount, 2);
  assert.equal(processResult.announcement.pushDelivered, 2);
  assert.equal(sentPayloads.length, 2);
  assert.equal(sentPayloads[0].channelId, 'subscription_alerts');
  assert.equal(sentPayloads[0].data.announcementId, pushed.id);
  assert.ok(sentPayloads[0].data.instituteId === 'inst_soon');

  const auditRows = await fs.runQuery('subscription_audit_logs');
  assert.equal(auditRows.some((a) => a.action === 'ANNOUNCEMENT_PUSH_SENT'), true);

  sentPayloads.length = 0;
  const fcmOnly = await saveAnnouncement(
    fs,
    {
      title: 'Push Only Notice',
      message: 'This must not appear in the in-app feed.',
      status: 'published',
      targetType: 'selected',
      targetInstituteIds: ['inst_soon'],
      deliveryChannel: 'fcm',
    },
    'admin_1',
    mockEnv,
    { send }
  );
  assert.ok(['queued', 'sent'].includes(fcmOnly.pushStatus));

  guard = 0;
  let fcmProcess;
  do {
    guard++;
    fcmProcess = await processAnnouncementPushBatch(mockEnv, fs, fcmOnly.id, { send });
  } while (fcmProcess.queue && !fcmProcess.queue.done && guard < 20);

  assert.equal(fcmProcess.announcement.pushStatus, 'sent');
  const inAppFeed = await listActiveAnnouncementsForInstitute(fs, 'inst_soon');
  assert.equal(inAppFeed.some((a) => a.id === fcmOnly.id), false);

  const future = new Date(Date.now() + 60 * 60 * 1000).toISOString();
  sentPayloads.length = 0;
  sentPayloads.length = 0;
  const scheduled = await saveAnnouncement(
    fs,
    {
      title: 'Scheduled Push',
      message: 'Delivered by the hourly worker',
      status: 'scheduled',
      targetType: 'selected',
      targetInstituteIds: ['inst_soon'],
      deliveryChannel: 'fcm',
      startsAt: future,
    },
    'admin_1',
    mockEnv,
    { send }
  );
  assert.equal(scheduled.pushStatus, 'pending');
  assert.equal(sentPayloads.length, 0);

  const noop = await processDueAnnouncements(mockEnv, fs, { send });
  assert.equal(noop.pushed, 0);

  const scheduledPath = `system_announcements/${scheduled.id}`;
  fs.docs.set(scheduledPath, {
    ...fs.docs.get(scheduledPath),
    startsAt: new Date(Date.now() - 60 * 1000).toISOString(),
  });

  const cron = await processDueAnnouncements(mockEnv, fs, { send });
  assert.equal(cron.published, 1);
  assert.equal(cron.pushed, 1);
  assert.equal(sentPayloads.length, 2);
  assert.equal(fs.docs.get(scheduledPath).pushStatus, 'sent');
});

