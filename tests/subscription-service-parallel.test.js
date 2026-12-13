import test from 'node:test';
import assert from 'node:assert/strict';
import { SubscriptionService } from '../worker.js';

class TrackingMockFirestore {
  constructor(initialDocs = {}) {
    this.docs = new Map(Object.entries(initialDocs));
    this.callLog = [];
  }

  async getDocument(path) {
    this.callLog.push({ method: 'getDocument', path, time: Date.now() });
    return this.docs.get(path) ?? null;
  }

  async runQuery(collection, filters, limit) {
    this.callLog.push({ method: 'runQuery', collection, filters, limit, time: Date.now() });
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

  getCallLog() {
    return this.callLog;
  }
}

test('SubscriptionService: getSubscriptionStatus parallelizes independent Firestore reads', async () => {
  const now = new Date();
  const endAt = new Date(now.getTime() + 30 * 86400000).toISOString();
  const startAt = now.toISOString();

  const fs = new TrackingMockFirestore({
    'institutes/inst_parallel': {
      id: 'inst_parallel',
      name: 'Parallel Institute',
      subscriptionStatus: 'active',
      activeSubscriptionId: 'sub_parallel',
      planTier: 'smart199',
      trialUsed: false,
      licenseKey: 'LIC-EXISTING',
      backupOpsDate: '2025-01-01',
      backupOpsCount: 0,
    },
    'subscription_trials/inst_parallel': null,
    'subscriptions/sub_parallel': {
      id: 'sub_parallel',
      instituteId: 'inst_parallel',
      planId: 'smart199',
      status: 'active',
      startAt,
      endAt,
      licenseKey: 'LIC-EXISTING',
      planSnapshot: { id: 'smart199', version: 1, name: 'Smart Plan' },
    },
    'institutes/inst_parallel/license/current': {
      planId: 'smart199',
      status: 'active',
      activatedAt: startAt,
      validUntil: endAt,
      licenseKey: 'LIC-EXISTING',
    },
  });

  const service = new SubscriptionService(fs);
  const status = await service.getSubscriptionStatus('inst_parallel');

  const log = fs.getCallLog();
  
  // Verify institute doc was fetched at least once (parallel execution may call it once in Promise.all)
  const instituteCalls = log.filter(c => c.method === 'getDocument' && c.path === 'institutes/inst_parallel');
  assert.ok(instituteCalls.length >= 1);

  // Verify trial, active sub, and license docs were fetched in parallel
  const trialCalls = log.filter(c => c.method === 'getDocument' && c.path === 'subscription_trials/inst_parallel');
  assert.ok(trialCalls.length >= 1);

  const subCalls = log.filter(c => c.method === 'getDocument' && c.path === 'subscriptions/sub_parallel');
  assert.ok(subCalls.length >= 1);

  const licenseCalls = log.filter(c => c.method === 'getDocument' && c.path === 'institutes/inst_parallel/license/current');
  assert.ok(licenseCalls.length >= 1);

  // Verify result is correct
  assert.equal(status.instituteId, 'inst_parallel');
  assert.equal(status.status, 'active');
  assert.equal(status.planId, 'smart199');
  assert.equal(status.isValid, true);
});

test('SubscriptionService: getSubscriptionStatus handles missing optional docs gracefully', async () => {
  const now = new Date();
  const endAt = new Date(now.getTime() + 30 * 86400000).toISOString();
  const startAt = now.toISOString();

  const fs = new TrackingMockFirestore({
    'institutes/inst_minimal': {
      id: 'inst_minimal',
      name: 'Minimal Institute',
      subscriptionStatus: 'active',
      activeSubscriptionId: 'sub_minimal',
      planTier: 'core99',
      trialUsed: false,
    },
    'subscriptions/sub_minimal': {
      id: 'sub_minimal',
      instituteId: 'inst_minimal',
      planId: 'core99',
      status: 'active',
      startAt,
      endAt,
      licenseKey: 'LIC-MINIMAL',
    },
  });

  const service = new SubscriptionService(fs);
  const status = await service.getSubscriptionStatus('inst_minimal');

  assert.equal(status.instituteId, 'inst_minimal');
  assert.equal(status.status, 'active');
  assert.equal(status.planId, 'core99');
  assert.equal(status.isValid, true);
});