import test from 'node:test';
import assert from 'node:assert/strict';
import worker, { validateProductionConfig } from '../worker.js';

const baseMockEnv = {
  FIREBASE_PROJECT_ID: 'test-project-id',
  FIREBASE_CLIENT_EMAIL: 'test@test-project-id.iam.gserviceaccount.com',
  FIREBASE_PRIVATE_KEY: '-----BEGIN PRIVATE KEY-----\nMIIEvgIBADANBgkqhkiG9w0BAQEFAASCBKgwggSkAgEAAoIBAQC...\n-----END PRIVATE KEY-----\n',
  PUBLIC_APP_ORIGIN: '*',
  ENVIRONMENT: 'production',
};

test('Fail-Closed Config: Missing RATE_LIMIT_KV with REQUIRE_RATE_LIMIT_KV=true throws SECURITY_CONFIG_ERROR', async () => {
  const env = {
    ...baseMockEnv,
    REQUIRE_RATE_LIMIT_KV: 'true',
    OTP_HMAC_SECRET: 'test-secret',
    LICENSE_SIGNING_PRIVATE_KEY: 'test-key',
    // RATE_LIMIT_KV intentionally omitted
  };

  const req = new Request('https://api.ryubreed.com/health', { method: 'GET' });
  const res = await worker.fetch(req, env, {});
  
  assert.equal(res.status, 500);
  const json = await res.json();
  assert.equal(json.success, false);
  assert.equal(json.error.code, 'SECURITY_CONFIG_ERROR');
  assert.ok(json.error.message.includes('RATE_LIMIT_KV'));
});

test('Fail-Closed Config: Missing OTP_HMAC_SECRET throws SECURITY_CONFIG_ERROR', async () => {
  const env = {
    ...baseMockEnv,
    REQUIRE_RATE_LIMIT_KV: 'true',
    RATE_LIMIT_KV: { async get() {}, async put() {} },
    // OTP_HMAC_SECRET intentionally omitted
    LICENSE_SIGNING_PRIVATE_KEY: 'test-key',
  };

  const req = new Request('https://api.ryubreed.com/health', { method: 'GET' });
  const res = await worker.fetch(req, env, {});
  
  assert.equal(res.status, 500);
  const json = await res.json();
  assert.equal(json.success, false);
  assert.equal(json.error.code, 'SECURITY_CONFIG_ERROR');
  assert.ok(json.error.message.includes('OTP_HMAC_SECRET'));
});

test('Fail-Closed Config: Missing LICENSE_SIGNING_PRIVATE_KEY throws SECURITY_CONFIG_ERROR', async () => {
  const env = {
    ...baseMockEnv,
    REQUIRE_RATE_LIMIT_KV: 'true',
    RATE_LIMIT_KV: { async get() {}, async put() {} },
    OTP_HMAC_SECRET: 'test-secret',
    // LICENSE_SIGNING_PRIVATE_KEY intentionally omitted
  };

  const req = new Request('https://api.ryubreed.com/health', { method: 'GET' });
  const res = await worker.fetch(req, env, {});
  
  assert.equal(res.status, 500);
  const json = await res.json();
  assert.equal(json.success, false);
  assert.equal(json.error.code, 'SECURITY_CONFIG_ERROR');
  assert.ok(json.error.message.includes('LICENSE_SIGNING_PRIVATE_KEY'));
});

test('Fail-Closed Config: All required secrets present allows request through', async () => {
  const env = {
    ...baseMockEnv,
    REQUIRE_RATE_LIMIT_KV: 'true',
    RATE_LIMIT_KV: { async get() { return null; }, async put() {} },
    OTP_HMAC_SECRET: 'test-secret-12345678901234567890',
    LICENSE_SIGNING_PRIVATE_KEY: 'test-key-data',
  };

  const req = new Request('https://api.ryubreed.com/health', { method: 'GET' });
  const res = await worker.fetch(req, env, {});
  
  // Should not be 500 SECURITY_CONFIG_ERROR
  // May be 200 or other error but NOT the config error
  assert.notEqual(res.status, 500);
});

test('Fail-Closed Config: Non-production environment skips validation', async () => {
  const env = {
    ...baseMockEnv,
    ENVIRONMENT: 'development',
    REQUIRE_RATE_LIMIT_KV: 'true',
    // Missing all required secrets
  };

  const req = new Request('https://api.ryubreed.com/health', { method: 'GET' });
  const res = await worker.fetch(req, env, {});
  
  // Should not be 500 SECURITY_CONFIG_ERROR in non-production
  assert.notEqual(res.status, 500);
});

test('Fail-Closed Config: Empty OTP_HMAC_SECRET throws SECURITY_CONFIG_ERROR', async () => {
  const env = {
    ...baseMockEnv,
    REQUIRE_RATE_LIMIT_KV: 'true',
    RATE_LIMIT_KV: { async get() {}, async put() {} },
    OTP_HMAC_SECRET: '',
    LICENSE_SIGNING_PRIVATE_KEY: 'test-key',
  };

  const req = new Request('https://api.ryubreed.com/health', { method: 'GET' });
  const res = await worker.fetch(req, env, {});
  
  assert.equal(res.status, 500);
  const json = await res.json();
  assert.equal(json.success, false);
  assert.equal(json.error.code, 'SECURITY_CONFIG_ERROR');
  assert.ok(json.error.message.includes('OTP_HMAC_SECRET'));
});

test('Fail-Closed Config: Empty LICENSE_SIGNING_PRIVATE_KEY throws SECURITY_CONFIG_ERROR', async () => {
  const env = {
    ...baseMockEnv,
    REQUIRE_RATE_LIMIT_KV: 'true',
    RATE_LIMIT_KV: { async get() {}, async put() {} },
    OTP_HMAC_SECRET: 'test-secret',
    LICENSE_SIGNING_PRIVATE_KEY: '',
  };

  const req = new Request('https://api.ryubreed.com/health', { method: 'GET' });
  const res = await worker.fetch(req, env, {});
  
  assert.equal(res.status, 500);
  const json = await res.json();
  assert.equal(json.success, false);
  assert.equal(json.error.code, 'SECURITY_CONFIG_ERROR');
  assert.ok(json.error.message.includes('LICENSE_SIGNING_PRIVATE_KEY'));
});