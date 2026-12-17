import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'fs';
import path from 'path';

/**
 * Build Consistency Tests
 * Verifies that worker.js output matches src source after build
 */

const SRC_DIR = path.join(process.cwd(), 'src');
const WORKER_JS = path.join(process.cwd(), 'worker.js');

function collectTsFiles(dir) {
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectTsFiles(full));
    } else if (entry.isFile() && entry.name.endsWith('.ts')) {
      results.push(full);
    }
  }
  return results;
}

test('Build Consistency: worker.js exists and is non-empty', () => {
  assert.ok(fs.existsSync(WORKER_JS), 'worker.js should exist after build');
  const stats = fs.statSync(WORKER_JS);
  assert.ok(stats.size > 1000, 'worker.js should have substantial content');
});

test('Build Consistency: All src/**/*.ts files are included in worker.js', () => {
  const tsFiles = collectTsFiles(SRC_DIR);
  const workerContent = fs.readFileSync(WORKER_JS, 'utf8');
  
  // Check each source file has a section marker in worker.js
  for (const tsFile of tsFiles) {
    const relPath = path.relative(process.cwd(), tsFile).replace(/\\/g, '/');
    const marker = `// === ${relPath} ===`;
    assert.ok(
      workerContent.includes(marker),
      `worker.js should contain marker for ${relPath}`
    );
  }
});

test('Build Consistency: No import/export statements remain in worker.js (bundled)', () => {
  const workerContent = fs.readFileSync(WORKER_JS, 'utf8');
  
  // Should not have ES module import/export syntax (except in comments, the entry point export default, and the final named exports)
  const lines = workerContent.split('\n');
  for (const line of lines) {
    const trimmed = line.trim();
    // Skip comments
    if (trimmed.startsWith('//') || trimmed.startsWith('/*')) continue;
    // Should not have import statements
    if (trimmed.match(/^import\s/)) {
      assert.fail(`worker.js should not have unbundled import: ${trimmed.slice(0, 80)}`);
    }
    // Should not have export statements except:
    // - export default { ... } (worker entry point)
    // - export { ... } at the end (named exports for testing)
    if (trimmed.match(/^export\s/) && 
        !trimmed.startsWith('export default {') && 
        !trimmed.startsWith('export {')) {
      assert.fail(`worker.js should not have unbundled export: ${trimmed.slice(0, 80)}`);
    }
  }
  
  // Verify the entry point export exists
  assert.ok(workerContent.includes('export default {'), 'worker.js should have entry point export');
  
  // Verify named exports exist for testing
  assert.ok(workerContent.includes('export {'), 'worker.js should have named exports for testing');
});

test('Build Consistency: DEFAULT_TRIAL_DAYS defined once authoritatively in config.ts', () => {
  const workerContent = fs.readFileSync(WORKER_JS, 'utf8');
  
  // Count occurrences of DEFAULT_TRIAL_DAYS = 7 (actual definition, not references)
  const definitionMatches = workerContent.match(/const DEFAULT_TRIAL_DAYS = 7;/g);
  // Should appear exactly once (in config.ts section)
  assert.equal(
    definitionMatches?.length || 0,
    1,
    'DEFAULT_TRIAL_DAYS = 7 should be defined exactly once in worker.js (from config.ts)'
  );
  
  // Should NOT have duplicate definition
  const allMatches = workerContent.match(/DEFAULT_TRIAL_DAYS\s*=/g);
  assert.equal(
    allMatches?.length || 0,
    1,
    'DEFAULT_TRIAL_DAYS should have only one assignment in worker.js'
  );
});

test('Build Consistency: Razorpay receipt ID generation uses crypto.randomUUID()', () => {
  const workerContent = fs.readFileSync(WORKER_JS, 'utf8');
  
  // Should use crypto.randomUUID() for receipt generation
  assert.ok(
    workerContent.includes('crypto.randomUUID()'),
    'worker.js should use crypto.randomUUID() for receipt ID generation'
  );
  
  // Should NOT use Date.now() for receipt
  const receiptLine = workerContent.match(/receipt:\s*`rcpt_[^`]*Date\.now\(\)/);
  assert.ok(
    !receiptLine,
    'worker.js should not use Date.now() for receipt ID (collision risk)'
  );
});

test('Build Consistency: Idempotency records include expiresAt TTL', () => {
  const workerContent = fs.readFileSync(WORKER_JS, 'utf8');
  
  // Check both verifyPayment and processWebhook create idempotency records with expiresAt
  const idempotencyCreations = workerContent.match(/idempotencyDocPath/g) || [];
  assert.ok(idempotencyCreations.length >= 2, 'Should have idempotency records in verifyPayment and processWebhook');
  
  // Check expiresAt is set with 24-hour TTL
  assert.ok(
    workerContent.includes('expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString()'),
    'worker.js should set 24-hour expiresAt TTL on idempotency records'
  );
});

test('Build Consistency: Webhook HMAC verified BEFORE rate limiting', () => {
  const workerContent = fs.readFileSync(WORKER_JS, 'utf8');
  
  // Find the early webhook signature verification block (before rate limiting)
  // This is the first occurrence of the webhook path check with signature verification
  const earlyWebhookCheck = workerContent.indexOf('path === \'/subscription/webhook\' && method === \'POST\'');
  assert.ok(earlyWebhookCheck !== -1, 'Should have early webhook path check');
  
  // Find the signature verification within that block
  const signatureVerifyIndex = workerContent.indexOf('verifySignatureConstantTime(signatureBuffer, signatureHeader)', earlyWebhookCheck);
  assert.ok(signatureVerifyIndex !== -1, 'Should have signature verification in early webhook block');
  
  // Find the rate limiting for webhook (should be AFTER the early verification)
  const webhookRateLimitIndex = workerContent.indexOf('path === \'/subscription/webhook\'', earlyWebhookCheck + 1);
  assert.ok(webhookRateLimitIndex !== -1, 'Should have webhook rate limiting');
  
  // The signature verification should come before the webhook rate limiting
  assert.ok(
    signatureVerifyIndex < webhookRateLimitIndex,
    'Webhook signature verification should occur before webhook rate limiting in worker.js'
  );
});

test('Build Consistency: CORS allows requests without Origin header (native Flutter)', () => {
  const workerContent = fs.readFileSync(WORKER_JS, 'utf8');
  
  // Check resolveCorsOrigin allows missing Origin
  assert.ok(
    workerContent.includes('if (!requestOrigin)') && 
    workerContent.includes('return { isAllowed: true, allowOriginHeader: null }'),
    'worker.js should allow requests without Origin header (native clients)'
  );
  
  // Check that browser origins are validated against ALLOWED_ORIGINS
  assert.ok(
    workerContent.includes('configured.includes(reqLower)'),
    'worker.js should validate browser Origin against ALLOWED_ORIGINS'
  );
});

test('Build Consistency: UTC date-boundary handling uses consistent methods', () => {
  const workerContent = fs.readFileSync(WORKER_JS, 'utf8');
  
  // Should use nowUtc/nowIso from dates utility
  assert.ok(
    workerContent.includes('nowUtc') || workerContent.includes('nowIso'),
    'worker.js should use centralized date utilities'
  );
  
  // Should use addDays for date arithmetic
  assert.ok(
    workerContent.includes('addDays('),
    'worker.js should use addDays for date arithmetic'
  );
  
  // Should use Date.UTC for calendar day boundaries
  assert.ok(
    workerContent.includes('Date.UTC(') || workerContent.includes('getUTCFullYear'),
    'worker.js should use UTC methods for date boundaries'
  );
});

test('Build Consistency: Queue-based FCM dispatch replaces hard recipient truncation', () => {
  const workerContent = fs.readFileSync(WORKER_JS, 'utf8');

  assert.ok(
    workerContent.includes('PUSH_BATCH_SIZE'),
    'worker.js should define bounded PUSH_BATCH_SIZE for queue execution'
  );

  assert.ok(
    workerContent.includes('processAnnouncementPushBatch') &&
      workerContent.includes('announcement_push_queue'),
    'worker.js should enqueue and process FCM deliveries in queue batches'
  );
});

test('Build Consistency: Processing lock for announcements uses expiresAt', () => {
  const workerContent = fs.readFileSync(WORKER_JS, 'utf8');
  
  assert.ok(
    workerContent.includes('announcement_push_lock'),
    'worker.js should have processing lock mechanism for announcements'
  );
  
  assert.ok(
    workerContent.includes('expiresAt: new Date(now + PROCESSING_LOCK_TTL_MS).toISOString()'),
    'worker.js should set expiresAt on processing locks'
  );
});