import test from 'node:test';
import assert from 'node:assert/strict';
import { signLicensePayload, verifySignedLicenseEnvelope } from '../worker.js';

test('License Signer: Production keys are non-extractable (extractable: false)', async () => {
  // Generate a proper Ed25519 PKCS#8 key for testing (extractable: true so we can export for test setup)
  const keyPair = await crypto.subtle.generateKey(
    { name: 'Ed25519' },
    true, // extractable: true for test setup only
    ['sign', 'verify']
  );
  const pkcs8 = await crypto.subtle.exportKey('pkcs8', keyPair.privateKey);
  const pkcs8B64 = Buffer.from(pkcs8).toString('base64url');
  
  // Also get the public key for verification
  const jwk = await crypto.subtle.exportKey('jwk', keyPair.publicKey);
  const publicKeyB64 = jwk.x;

  const env = {
    ENVIRONMENT: 'production',
    FIREBASE_PROJECT_ID: 'test-project',
    LICENSE_SIGNING_PRIVATE_KEY: pkcs8B64,
    LICENSE_SIGNING_KEY_ID: 'ed25519-test-v1',
  };

  const payload = { instituteId: 'inst_1', planId: 'smart199', test: true };
  const envelope = await signLicensePayload(payload, env);
  
  assert.equal(envelope.sigAlg, 'Ed25519');
  assert.equal(envelope.keyId, 'ed25519-test-v1');
  assert.ok(envelope.signature);
  assert.ok(envelope.payloadB64);
  // Production keys should NOT have publicKeyB64 in envelope (non-extractable)
  assert.equal(envelope.publicKeyB64, undefined);
  
  // Verify the envelope can be verified with explicit public key
  const verified = await verifySignedLicenseEnvelope(envelope, env, publicKeyB64);
  assert.ok(verified);
  assert.equal(verified.instituteId, 'inst_1');
  assert.equal(verified.planId, 'smart199');
});

test('License Signer: Dev/test keys are extractable for JWK export', async () => {
  const env = {
    ENVIRONMENT: 'development',
    FIREBASE_PROJECT_ID: 'test-project',
    // No LICENSE_SIGNING_PRIVATE_KEY - should derive deterministic key
  };

  const payload = { instituteId: 'inst_2', planId: 'core99', test: true };
  const envelope = await signLicensePayload(payload, env);
  
  assert.equal(envelope.sigAlg, 'Ed25519');
  assert.equal(envelope.keyId, 'ed25519-dev-v1');
  assert.ok(envelope.signature);
  assert.ok(envelope.payloadB64);
  // Dev keys should have publicKeyB64 available via JWK export
  assert.ok(envelope.publicKeyB64);
  
  const verified = await verifySignedLicenseEnvelope(envelope, env);
  assert.ok(verified);
});

test('License Signer: Production without LICENSE_SIGNING_PRIVATE_KEY throws SECURITY_CONFIG_ERROR', async () => {
  const env = {
    ENVIRONMENT: 'production',
    FIREBASE_PROJECT_ID: 'prod-project',
    // Missing LICENSE_SIGNING_PRIVATE_KEY
  };

  const payload = { instituteId: 'inst_3', planId: 'smart199' };
  
  await assert.rejects(
    async () => await signLicensePayload(payload, env),
    (err) => {
      assert.match(err.message, /SECURITY_CONFIG_ERROR/);
      assert.match(err.message, /LICENSE_SIGNING_PRIVATE_KEY/);
      return true;
    }
  );
});

test('License Signer: Test environment without LICENSE_SIGNING_PRIVATE_KEY works with derived key', async () => {
  const env = {
    ENVIRONMENT: 'test',
    FIREBASE_PROJECT_ID: 'test-project-id',
    // Missing LICENSE_SIGNING_PRIVATE_KEY - should work in test
  };

  const payload = { instituteId: 'inst_4', planId: 'smart199' };
  const envelope = await signLicensePayload(payload, env);
  
  assert.ok(envelope);
  assert.equal(envelope.keyId, 'ed25519-dev-v1');
});