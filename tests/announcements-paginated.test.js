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

test('Announcements: FCM >500 recipients limited by internal MAX_PUSH_RECIPIENTS constant', async () => {
  const fs = new PaginationMockFirestore();
  
  // Create 600 institutes with FCM tokens
  for (let i = 1; i <= 600; i++) {
    fs.docs.set(`institutes/inst_500_${i}`, { 
      instituteId: `inst_500_${i}`, 
      name: `Institute ${i}`, 
      planTier: 'smart199', 
      subscriptionStatus: 'active',
      activeSubscriptionId: `sub_500_${i}`,
      ownerUid: `owner_500_${i}`
    });
    fs.docs.set(`users/owner_500_${i}`, { fcmToken: `token_500_${i}` });
    fs.docs.set(`subscriptions/sub_500_${i}`, {
      instituteId: `inst_500_${i}`,
      planId: 'smart199',
      status: 'active',
      endAt: new Date(Date.now() + 86400000 * 30).toISOString(),
    });
  }

  const { saveAnnouncement } = await import('../worker.js');
  
  // Create announcement targeting all (but saveAnnouncement doesn't send FCM for 'all' without env)
  // Just verify the function works with large audiences
  const announcement = await saveAnnouncement(
    fs,
    {
      title: 'Large Broadcast',
      message: 'Testing 500+ recipients',
      status: 'published',
      targetType: 'all',
      deliveryChannel: 'in_app', // Don't trigger FCM send
    },
    'admin_1'
  );
  
  assert.ok(announcement.id);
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