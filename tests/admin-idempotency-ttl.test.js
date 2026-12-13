import test from 'node:test';
import assert from 'node:assert/strict';
import { withAdminIdempotency } from '../worker.js';

class TtlMockFirestore {
  constructor(initialDocs = {}) {
    this.docs = new Map(Object.entries(initialDocs));
  }

  async getDocument(path) {
    const doc = this.docs.get(path);
    if (!doc) return null;
    // Check TTL expiration
    if (doc.expiresAt && new Date(doc.expiresAt).getTime() < Date.now()) {
      this.docs.delete(path);
      return null;
    }
    return { ...doc };
  }

  async setDocument(path, data) {
    this.docs.set(path, { ...data });
    return this.docs.get(path);
  }
}

test('Admin Idempotency: Stores expiresAt field with 24-hour TTL', async () => {
  const fs = new TtlMockFirestore();
  const mockRequest = new Request('https://api.test/admin/test', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'idempotency-key': 'test-key-1' },
  });
  const origin = null;
  let actionCalled = 0;

  const response = await withAdminIdempotency(
    mockRequest,
    undefined,
    fs,
    'admin_123',
    { testData: 'value' },
    origin,
    async () => {
      actionCalled++;
      return { success: true, actionCalls: actionCalled };
    }
  );

  assert.equal(response.status, 200);
  const body = await response.json();
  assert.equal(body.success, true);
  assert.equal(body.data.actionCalls, 1);

  // Check stored document has expiresAt
  const stored = fs.docs.get('admin_idempotency/admin_123_test-key-1');
  assert.ok(stored);
  assert.ok(stored.expiresAt);
  assert.ok(new Date(stored.expiresAt).getTime() > Date.now());
  const ttlHours = (new Date(stored.expiresAt).getTime() - Date.now()) / (1000 * 60 * 60);
  assert.ok(ttlHours > 23 && ttlHours <= 25, 'TTL should be ~24 hours');
});

test('Admin Idempotency: Returns cached result on replay', async () => {
  const fs = new TtlMockFirestore();
  const mockRequest = new Request('https://api.test/admin/test', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'idempotency-key': 'test-key-2' },
  });
  const origin = null;
  let actionCalled = 0;

  // First call
  const response1 = await withAdminIdempotency(
    mockRequest,
    undefined,
    fs,
    'admin_123',
    { testData: 'value' },
    origin,
    async () => {
      actionCalled++;
      return { success: true, actionCalls: actionCalled };
    }
  );

  assert.equal(response1.status, 200);
  const body1 = await response1.json();
  assert.equal(body1.data.actionCalls, 1);

  // Second call with same idempotency key
  const response2 = await withAdminIdempotency(
    mockRequest,
    undefined,
    fs,
    'admin_123',
    { testData: 'value' },
    origin,
    async () => {
      actionCalled++;
      return { success: true, actionCalls: actionCalled };
    }
  );

  assert.equal(response2.status, 200);
  const body2 = await response2.json();
  assert.equal(body2.idempotentReplay, true);
  assert.equal(body2.data.actionCalls, 1); // Action should NOT be called again
  assert.equal(actionCalled, 1);
});

test('Admin Idempotency: Expired entries are not replayed', async () => {
  const fs = new TtlMockFirestore({
    'admin_idempotency/admin_123_expired-key': {
      adminUid: 'admin_123',
      idempotencyKey: 'expired-key',
      result: { success: true, cached: true },
      createdAt: new Date(Date.now() - 25 * 60 * 60 * 1000).toISOString(), // 25 hours ago
      expiresAt: new Date(Date.now() - 1 * 60 * 60 * 1000).toISOString(), // 1 hour ago (expired)
    }
  });
  const mockRequest = new Request('https://api.test/admin/test', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'idempotency-key': 'expired-key' },
  });
  const origin = null;
  let actionCalled = 0;

  const response = await withAdminIdempotency(
    mockRequest,
    undefined,
    fs,
    'admin_123',
    { testData: 'value' },
    origin,
    async () => {
      actionCalled++;
      return { success: true, actionCalls: actionCalled, fresh: true };
    }
  );

  assert.equal(response.status, 200);
  const body = await response.json();
  assert.equal(body.idempotentReplay, undefined); // Not a replay
  assert.equal(body.data.fresh, true);
  assert.equal(actionCalled, 1);
});