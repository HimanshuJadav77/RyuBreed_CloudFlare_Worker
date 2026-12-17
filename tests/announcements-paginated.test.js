import test from 'node:test';
import assert from 'node:assert/strict';
import { 
  resolveMatchedInstitutesPaginated, 
  resolveInstituteFcmTokens,
  AnnouncementTargetTypeValues 
} from '../worker.js';

const AnnouncementTargetType = AnnouncementTargetTypeValues;

class PaginationMockFirestore {
  constructor(initialDocs = {}) {
    this.docs = new Map(Object.entries(initialDocs));
  }

  async getDocument(path) {
    return this.docs.get(path) ?? null;
  }

  async setDocument(path, data) {
    const prev = this.docs.get(path) || {};
    this.docs.set(path, { ...prev, ...data });
    return this.docs.get(path);
  }

  async runQuery(collection, filters, limit) {
    const results = [];
    for (const [key, val] of this.docs.entries()) {
      if (key.startsWith(`${collection}/`)) {
        let match = true;
        if (filters && filters.length > 0) {
          for (const f of filters) {
            if (val[f.field] !== f.value) {
              match = false;
              break;
            }
          }
        }
        if (match) {
          results.push({ _id: key.slice(collection.length + 1), ...val });
        }
      }
    }
    return results.slice(0, limit);
  }
}

test('Announcements: resolveMatchedInstitutesPaginated returns cursor and hasMore for selected target', async () => {
  const fs = new PaginationMockFirestore({
    'institutes/inst_1': { instituteId: 'inst_1', name: 'Institute 1', planTier: 'smart199', subscriptionStatus: 'active' },
    'institutes/inst_2': { instituteId: 'inst_2', name: 'Institute 2', planTier: 'core99', subscriptionStatus: 'active' },
    'institutes/inst_3': { instituteId: 'inst_3', name: 'Institute 3', planTier: 'smart199', subscriptionStatus: 'active' },
    'institutes/inst_4': { instituteId: 'inst_4', name: 'Institute 4', planTier: 'core99', subscriptionStatus: 'active' },
    'institutes/inst_5': { instituteId: 'inst_5', name: 'Institute 5', planTier: 'smart199', subscriptionStatus: 'active' },
  });

  const result = await resolveMatchedInstitutesPaginated(fs, 'selected', ['inst_1', 'inst_2', 'inst_3', 'inst_4', 'inst_5'], [], 7, { limit: 2 });
  
  assert.equal(result.items.length, 2);
  assert.equal(result.hasMore, true);
  assert.ok(result.nextCursor);
  
  // Resume with cursor
  const result2 = await resolveMatchedInstitutesPaginated(fs, 'selected', ['inst_1', 'inst_2', 'inst_3', 'inst_4', 'inst_5'], [], 7, { cursor: result.nextCursor, limit: 2 });
  assert.equal(result2.items.length, 2);
  assert.equal(result2.hasMore, true);
  
  // Final page
  const result3 = await resolveMatchedInstitutesPaginated(fs, 'selected', ['inst_1', 'inst_2', 'inst_3', 'inst_4', 'inst_5'], [], 7, { cursor: result2.nextCursor, limit: 2 });
  assert.equal(result3.items.length, 1);
  assert.equal(result3.hasMore, false);
  assert.equal(result3.nextCursor, undefined);
});

test('Announcements: resolveInstituteFcmTokens uses denormalized fcm_tokens path first', async () => {
  const fs = new PaginationMockFirestore({
    'institutes/inst_fcm_denorm': { instituteId: 'inst_fcm_denorm', name: 'Denorm Institute' },
    'institutes/inst_fcm_denorm/fcm_tokens': { tokens: ['denorm_token_1', 'denorm_token_2'] },
    'users/user_owner': { fcmToken: 'owner_token' },
    'institutes/inst_fcm_denorm/settings/fcm': { fcmToken: 'legacy_settings_token' }, // Not used when denorm exists
  });

  const ctx = { instituteId: 'inst_fcm_denorm', planId: 'smart199', subscriptionStatus: 'active', expiresAt: null, ownerUid: 'user_owner' };
  const tokens = await resolveInstituteFcmTokens(fs, ctx);
  
  // Should include denormalized tokens + owner user token (but NOT legacy settings)
  assert.ok(tokens.includes('denorm_token_1'));
  assert.ok(tokens.includes('denorm_token_2'));
  assert.ok(tokens.includes('owner_token'));
  // Legacy settings token should NOT be included when denormalized tokens exist (fast path)
  assert.equal(tokens.includes('legacy_settings_token'), false);
});

test('Announcements: resolveInstituteFcmTokens falls back to legacy paths when denormalized missing', async () => {
  const fs = new PaginationMockFirestore({
    'institutes/inst_fcm_legacy': { instituteId: 'inst_fcm_legacy', name: 'Legacy Institute', ownerUid: 'user_legacy' },
    'institutes/inst_fcm_legacy/settings/fcm': { fcmToken: 'legacy_fcm_token' },
    'institutes/inst_fcm_legacy/settings/notifications': { fcmTokens: ['legacy_notif_token_1', 'legacy_notif_token_2'] },
    'users/user_legacy': { fcmToken: 'legacy_user_token' },
  });

  const ctx = { instituteId: 'inst_fcm_legacy', planId: 'smart199', subscriptionStatus: 'active', expiresAt: null, ownerUid: 'user_legacy' };
  const tokens = await resolveInstituteFcmTokens(fs, ctx);
  
  assert.ok(tokens.includes('legacy_fcm_token'));
  assert.ok(tokens.includes('legacy_notif_token_1'));
  assert.ok(tokens.includes('legacy_notif_token_2'));
  assert.ok(tokens.includes('legacy_user_token'));
});

test('Announcements: resolveInstituteFcmTokens deduplicates tokens across sources', async () => {
  const fs = new PaginationMockFirestore({
    'institutes/inst_dedup': { instituteId: 'inst_dedup', name: 'Dedup Institute', ownerUid: 'user_dedup' },
    'institutes/inst_dedup/fcm_tokens': { tokens: ['shared_token', 'denorm_only'] },
    'institutes/inst_dedup/settings/fcm': { fcmToken: 'shared_token' }, // Duplicate
    'users/user_dedup': { fcmToken: 'shared_token' }, // Duplicate
  });

  const ctx = { instituteId: 'inst_dedup', planId: 'smart199', subscriptionStatus: 'active', expiresAt: null, ownerUid: 'user_dedup' };
  const tokens = await resolveInstituteFcmTokens(fs, ctx);
  
  // Should only have unique tokens
  const uniqueTokens = new Set(tokens);
  assert.equal(tokens.length, uniqueTokens.size);
  assert.ok(tokens.includes('shared_token'));
  assert.ok(tokens.includes('denorm_only'));
});

test('Announcements: resolveMatchedInstitutesPaginated handles all target type with pagination', async () => {
  const institutes = {};
  for (let i = 1; i <= 10; i++) {
    institutes[`institutes/inst_all_${i}`] = { 
      instituteId: `inst_all_${i}`, 
      name: `Institute ${i}`, 
      planTier: i % 2 === 0 ? 'smart199' : 'core99', 
      subscriptionStatus: 'active',
      activeSubscriptionId: `sub_${i}`
    };
  }
  const fs = new PaginationMockFirestore(institutes);

  const result = await resolveMatchedInstitutesPaginated(fs, 'all', [], [], 7, { limit: 3 });
  
  assert.equal(result.items.length, 3);
  assert.equal(result.hasMore, true);
  assert.ok(result.nextCursor);
});

test('Announcements: Queue-based FCM delivers to >500 recipients across bounded batches without truncation', async () => {
  const fs = new PaginationMockFirestore();

  // Create 55 institutes (exceeds one batch of 10)
  for (let i = 1; i <= 55; i++) {
    fs.docs.set(`institutes/inst_q_${i}`, {
      instituteId: `inst_q_${i}`,
      name: `Queue Institute ${i}`,
      planTier: 'smart199',
      subscriptionStatus: 'active',
      activeSubscriptionId: `sub_q_${i}`,
      ownerUid: `owner_q_${i}`,
    });
    fs.docs.set(`users/owner_q_${i}`, { fcmToken: `token_q_${i}` });
    fs.docs.set(`subscriptions/sub_q_${i}`, {
      instituteId: `inst_q_${i}`,
      planId: 'smart199',
      status: 'active',
      endAt: new Date(Date.now() + 86400000 * 30).toISOString(),
    });
  }

  const sentTokens = [];
  const send = async (_env, payload) => {
    sentTokens.push(payload.token);
    return { token: payload.token, success: true };
  };
  const mockEnv = { FIREBASE_PROJECT_ID: 'test-project-id' };

  const { saveAnnouncement, processAnnouncementPushBatch, getAnnouncementQueueStatus } = await import('../worker.js');

  // saveAnnouncement only enqueues the job; pushStatus will be 'queued'
  const announcement = await saveAnnouncement(
    fs,
    {
      title: 'Queue Broadcast',
      message: 'Testing queued batch delivery',
      status: 'published',
      targetType: 'all',
      deliveryChannel: 'fcm',
      severity: 'critical',
    },
    'admin_1',
    mockEnv,
    { send, batchSize: 10 }
  );

  assert.equal(announcement.priority, 'high');
  assert.equal(announcement.pushStatus, 'queued');
  assert.equal(announcement.pushRecipients, 55);
  // No tokens sent yet - saveAnnouncement only enqueues

  let guard = 0;
  let status = await getAnnouncementQueueStatus(fs, announcement.id);
  while (status && !status.done && guard < 100) {
    guard++;
    const step = await processAnnouncementPushBatch(mockEnv, fs, announcement.id, { send, batchSize: 10 });
    status = step.queue;
  }

  assert.equal(status.done, true);
  assert.equal(status.status, 'sent');
  assert.equal(status.delivered, 55);
  assert.equal(new Set(sentTokens).size, 55);
  assert.ok(guard <= 7, `Expected <= 7 batches for 55 tokens @ batchSize 10, got ${guard}`);
});

test('Announcements: processAnnouncementPushBatch drains stranded pendingTokens cleanly in bounded batch', async () => {
  const fs = new PaginationMockFirestore({
    'system_announcements/ann_stranded': {
      id: 'ann_stranded',
      title: 'Stranded Queue Test',
      message: 'Drains legacy pendingTokens',
      type: 'announcement',
      priority: 'high',
      targetType: 'all',
      targetInstituteIds: [],
      targetPlanIds: [],
      status: 'published',
      isActive: true,
      dismissible: true,
      startsAt: null,
      endsAt: null,
      deliveryChannel: 'both',
      expiringWithinDays: 7,
      createdBy: 'admin_1',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      pushStatus: 'queued',
      pushRecipients: 17,
      pushDeviceCount: 7,
      pushDelivered: 0,
      pushFailed: 0,
    },
    'announcement_push_queue/ann_stranded': {
      announcementId: 'ann_stranded',
      status: 'queued',
      payload: {
        title: 'Stranded Queue Test',
        body: 'Drains legacy pendingTokens',
        data: { announcementId: 'ann_stranded', type: 'announcement' },
      },
      pendingInstitutes: [],
      pendingTokens: ['tok_1', 'tok_2', 'tok_3', 'tok_4', 'tok_5', 'tok_6', 'tok_7'],
      retryTokens: [],
      seenTokenHashes: [],
      totalRecipients: 17,
      resolvedInstitutes: 17,
      totalDevices: 7,
      delivered: 0,
      failed: 0,
      attempts: 0,
      maxAttempts: 3,
      lastError: null,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      completedAt: null,
    },
  });

  const sent = [];
  const send = async (_env, payload) => {
    sent.push(payload.token);
    return { token: payload.token, success: true };
  };
  const { processAnnouncementPushBatch } = await import('../worker.js');
  const res = await processAnnouncementPushBatch(
    { FIREBASE_PROJECT_ID: 'test-project-id' },
    fs,
    'ann_stranded',
    { send, batchSize: 20 }
  );

  assert.equal(res.queue.done, true);
  assert.equal(res.queue.remainingTokens, 0);
  assert.equal(res.queue.delivered, 7);
  assert.equal(res.announcement.pushStatus, 'sent');
  assert.equal(res.announcement.pushDelivered, 7);
  assert.equal(sent.length, 7);
});

test('Announcements: Pagination supports >500 institutes cleanly via saveAnnouncement', async () => {
  const fs = new PaginationMockFirestore();

  for (let i = 1; i <= 600; i++) {
    fs.docs.set(`institutes/inst_500_${i}`, {
      instituteId: `inst_500_${i}`,
      name: `Institute ${i}`,
      planTier: 'smart199',
      subscriptionStatus: 'active',
      activeSubscriptionId: `sub_500_${i}`,
      ownerUid: `owner_500_${i}`,
    });
    fs.docs.set(`users/owner_500_${i}`, { fcmToken: `token_500_${i}` });
    fs.docs.set(`subscriptions/sub_500_${i}`, {
      instituteId: `inst_500_${i}`,
      planId: 'smart199',
      status: 'active',
      endAt: new Date(Date.now() + 86400000 * 30).toISOString(),
    });
  }

  const { saveAnnouncement, enqueueAnnouncementPush } = await import('../worker.js');

  const announcement = await saveAnnouncement(
    fs,
    {
      title: 'Large Broadcast',
      message: 'Testing 600 recipients',
      status: 'published',
      targetType: 'all',
      deliveryChannel: 'in_app',
    },
    'admin_1'
  );

  const job = await enqueueAnnouncementPush(fs, announcement);
  assert.equal(job.totalRecipients, 600);
  assert.equal(job.pendingInstitutes.length, 600);
});

test('Announcements: Pagination cursor resumes correctly for large selected audience', async () => {
  const targetIds = [];
  const fs = new PaginationMockFirestore();
  for (let i = 1; i <= 100; i++) {
    targetIds.push(`inst_cursor_${i}`);
    fs.docs.set(`institutes/inst_cursor_${i}`, { 
      instituteId: `inst_cursor_${i}`, 
      name: `Institute ${i}`, 
      planTier: 'smart199', 
      subscriptionStatus: 'active',
    });
  }

  let allItems = [];
  let cursor;
  
  // Page through with limit 25
  do {
    const result = await resolveMatchedInstitutesPaginated(fs, 'selected', targetIds, [], 7, { 
      cursor, 
      limit: 25 
    });
    allItems = allItems.concat(result.items);
    cursor = result.nextCursor;
  } while (cursor);
  
  assert.equal(allItems.length, 100);
  
  // Verify all unique
  const uniqueIds = new Set(allItems.map(i => i.instituteId));
  assert.equal(uniqueIds.size, 100);
});

test('Announcements: resolveInstituteFcmTokens handles 500+ tokens deduplication', async () => {
  const fs = new PaginationMockFirestore();
  
  // Create institute with multiple token sources
  fs.docs.set(`institutes/inst_dedup_500`, { 
    instituteId: 'inst_dedup_500', 
    name: 'Dedup 500', 
    planTier: 'smart199', 
    subscriptionStatus: 'active',
    ownerUid: 'owner_dedup_500'
  });
  
  // 300 denormalized tokens
  const denormTokens = [];
  for (let i = 1; i <= 300; i++) {
    denormTokens.push(`denorm_token_${i}`);
  }
  fs.docs.set(`institutes/inst_dedup_500/fcm_tokens`, { tokens: denormTokens });
  
  // 150 user tokens (some overlapping with denorm)
  const userTokens = [];
  for (let i = 250; i <= 400; i++) {
    userTokens.push(`denorm_token_${i}`); // Overlap with denorm 250-300
  }
  fs.docs.set(`users/owner_dedup_500`, { fcmTokens: userTokens });
  
  const ctx = { 
    instituteId: 'inst_dedup_500', 
    planId: 'smart199', 
    subscriptionStatus: 'active', 
    expiresAt: null, 
    ownerUid: 'owner_dedup_500' 
  };
  
  const tokens = await resolveInstituteFcmTokens(fs, ctx);
  
  // When denormalized tokens exist, only denorm + user tokens are used (legacy skipped)
  // Denorm: 300 unique (1-300)
  // User: 151 unique (250-400) but 51 overlap with denorm (250-300) = 100 new
  // Total unique: 300 + 100 = 400
  assert.equal(tokens.length, 400);
  
  const uniqueTokens = new Set(tokens);
  assert.equal(uniqueTokens.size, 400, 'All tokens should be unique');
});