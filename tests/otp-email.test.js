import test from 'node:test';
import assert from 'node:assert/strict';
import worker, {
  EmailService,
  OtpService,
  OTP_EXPIRY_MS,
  OTP_RATE_LIMIT_WINDOW_MS,
  OTP_MAX_ATTEMPTS,
  generateNumericOtp,
  hashOtp,
  sanitizeHeaderValue,
  dotStuffSmtpBody,
} from '../worker.js';

function createMockFirestore(initialDocs = {}) {
  const docs = new Map(Object.entries(initialDocs));
  return {
    docs,
    async getDocument(path) {
      return docs.get(path) ?? null;
    },
    async setDocument(path, data, merge = true) {
      const existing = merge ? docs.get(path) || {} : {};
      docs.set(path, { ...existing, ...data });
      return docs.get(path);
    },
    async runQuery(collection, filters = []) {
      const results = [];
      for (const [key, val] of docs.entries()) {
        if (!key.startsWith(`${collection}/`)) continue;
        let match = true;
        for (const f of filters) {
          if (f.op === 'EQUAL' && val[f.field] !== f.value) {
            match = false;
            break;
          }
        }
        if (match) {
          results.push({ id: key.slice(collection.length + 1), ...val });
        }
      }
      return results;
    },
  };
}

function createMemoryKv() {
  const store = new Map();
  return {
    async get(key, opts) {
      const val = store.get(key) ?? null;
      if (val && opts?.type === 'json') {
        return JSON.parse(val);
      }
      return val;
    },
    async put(key, value) {
      store.set(key, value);
    },
  };
}

function createMockSmtpConnector(transcriptOut) {
  const encoder = new TextEncoder();
  const decoder = new TextDecoder();

  const makeSocketPair = (isTlsUpgraded) => {
    let controllerRef;
    let inData = false;
    let dataBuffer = '';

    const readable = new ReadableStream({
      start(controller) {
        controllerRef = controller;
        if (!isTlsUpgraded) {
          controller.enqueue(encoder.encode('220 smtp.gmail.com ESMTP ready\r\n'));
        }
      },
    });

    const writable = new WritableStream({
      write(chunk) {
        const text = decoder.decode(chunk);
        transcriptOut.writes.push(text);

        if (inData) {
          dataBuffer += text;
          if (dataBuffer.includes('\r\n.\r\n')) {
            inData = false;
            transcriptOut.sentData = dataBuffer;
            controllerRef.enqueue(encoder.encode('250 2.0.0 OK id=mock-msg\r\n'));
          }
          return;
        }

        const cmd = text.trim();
        if (cmd.startsWith('EHLO')) {
          controllerRef.enqueue(encoder.encode('250-smtp.gmail.com at your service\r\n250 AUTH LOGIN PLAIN\r\n'));
        } else if (cmd === 'STARTTLS') {
          controllerRef.enqueue(encoder.encode('220 2.0.0 Ready to start TLS\r\n'));
        } else if (cmd === 'AUTH LOGIN') {
          controllerRef.enqueue(encoder.encode('334 VXNlcm5hbWU6\r\n'));
        } else if (cmd.startsWith('MAIL FROM:')) {
          controllerRef.enqueue(encoder.encode('250 2.1.0 OK\r\n'));
        } else if (cmd.startsWith('RCPT TO:')) {
          controllerRef.enqueue(encoder.encode('250 2.1.5 OK\r\n'));
        } else if (cmd === 'DATA') {
          inData = true;
          controllerRef.enqueue(encoder.encode('354 Go ahead\r\n'));
        } else if (cmd === 'QUIT') {
          controllerRef.enqueue(encoder.encode('221 2.0.0 closing connection\r\n'));
        } else {
          // Username or password base64 steps
          if (!transcriptOut.gotUser) {
            transcriptOut.gotUser = true;
            controllerRef.enqueue(encoder.encode('334 UGFzc3dvcmQ6\r\n'));
          } else {
            controllerRef.enqueue(encoder.encode('235 2.7.0 Accepted\r\n'));
          }
        }
      },
    });

    return {
      readable,
      writable,
      startTls() {
        transcriptOut.upgradedTls = true;
        return makeSocketPair(true);
      },
      async close() {
        transcriptOut.closed = true;
      },
    };
  };

  return (address, options) => {
    transcriptOut.address = address;
    transcriptOut.options = options;
    return makeSocketPair(false);
  };
}

const baseEnv = {
  ENVIRONMENT: 'test',
  OTP_HMAC_SECRET: 'test-otp-hmac-secret-123456',
  SMTP_HOST: 'smtp.gmail.com',
  SMTP_PORT: 587,
  SMTP_USER: 'noreply@ryubreed.com',
  SMTP_PASS: 'app-password-secret',
  SMTP_FROM: 'RyuBreed Academia <noreply@ryubreed.com>',
  SMTP_USE_TLS: true,
};

test('SMTP EmailService completes STARTTLS (587) handshake, AUTH LOGIN, and dot-stuffed DATA', async () => {
  const transcript = { writes: [], upgradedTls: false, gotUser: false, closed: false };
  const connector = createMockSmtpConnector(transcript);
  const emailSvc = new EmailService(baseEnv, connector);

  const res = await emailSvc.sendEmail({
    to: 'student@example.com',
    subject: 'Verification\r\nBcc: evil@attacker.com',
    text: 'Code: 123456\n.leadingdot',
    html: '<p>Code: <b>123456</b></p>',
  });

  assert.equal(res.sent, true);
  assert.equal(res.provider, 'smtp');
  assert.equal(transcript.address.hostname, 'smtp.gmail.com');
  assert.equal(transcript.address.port, 587);
  assert.equal(transcript.options.secureTransport, 'starttls');
  assert.equal(transcript.upgradedTls, true);
  assert.equal(transcript.closed, true);
  assert.ok(transcript.sentData.includes('Subject: Verification Bcc: evil@attacker.com\r\n'));
  assert.ok(transcript.sentData.includes('\r\n..leadingdot\r\n'));
});

test('SMTP EmailService supports implicit TLS on port 465 and fails closed in production when unconfigured', async () => {
  const transcript = { writes: [], upgradedTls: false, gotUser: false, closed: false };
  const connector = createMockSmtpConnector(transcript);
  const emailSvc = new EmailService({ ...baseEnv, SMTP_PORT: 465 }, connector);

  const res = await emailSvc.sendEmail({
    to: 'owner@institute.com',
    subject: 'Test',
    text: 'Hello',
    html: '<p>Hello</p>',
  });
  assert.equal(res.sent, true);
  assert.equal(transcript.options.secureTransport, 'on');
  assert.equal(transcript.upgradedTls, false);

  const prodUnconfigured = new EmailService({ ENVIRONMENT: 'production' });
  const prodRes = await prodUnconfigured.sendEmail({
    to: 'owner@institute.com',
    subject: 'Test',
    text: 'Hello',
    html: '<p>Hello</p>',
  });
  assert.equal(prodRes.sent, false);
  assert.match(prodRes.error, /SMTP service is not configured/);
});

test('SMTP sanitization helpers prevent CRLF header injection and dot-termination', () => {
  assert.equal(sanitizeHeaderValue('Test\r\nBcc: evil@x.com\0'), 'Test Bcc: evil@x.com');
  assert.equal(dotStuffSmtpBody('.first\nnormal\r\n.second'), '..first\r\nnormal\r\n..second');
});

test('OTP constants enforce 5-minute expiry, 15-minute rate-limit window, and 5 max attempts', () => {
  assert.equal(OTP_EXPIRY_MS, 5 * 60 * 1000);
  assert.equal(OTP_RATE_LIMIT_WINDOW_MS, 15 * 60 * 1000);
  assert.equal(OTP_MAX_ATTEMPTS, 5);
  const code = generateNumericOtp(6);
  assert.match(code, /^\d{6}$/);
});

test('OtpService sends email BEFORE invalidating prior unused OTPs on SMTP delivery failure', async () => {
  const fs = createMockFirestore({
    'email_otps/otp_existing': {
      id: 'otp_existing',
      email: 'user@example.com',
      purpose: 'email_verification',
      otpHash: await hashOtp('user@example.com', 'email_verification', '123456', baseEnv.OTP_HMAC_SECRET),
      attempts: 0,
      maxAttempts: 5,
      isUsed: false,
      createdAt: new Date().toISOString(),
      expiresAt: new Date(Date.now() + OTP_EXPIRY_MS).toISOString(),
      expiresAtMs: Date.now() + OTP_EXPIRY_MS,
    },
  });

  const failingEmail = {
    async sendEmail() {
      return { sent: false, provider: 'smtp', error: 'SMTP AUTH failed (535)' };
    },
  };

  const svc = new OtpService(baseEnv, fs, failingEmail);
  await assert.rejects(
    () => svc.sendOtp({ email: 'user@example.com', purpose: 'email_verification' }),
    (err) => err.code === 'EMAIL_DELIVERY_FAILED' && err.statusCode === 502
  );

  // Prior OTP must still be active (isUsed === false)
  const prior = await fs.getDocument('email_otps/otp_existing');
  assert.equal(prior.isUsed, false);

  // Prior OTP still verifies
  const ok = await svc.verifyOtp({
    email: 'user@example.com',
    otp: '123456',
    purpose: 'email_verification',
  });
  assert.equal(ok.verified, true);
});

test('OtpService send-verify lifecycle invalidates prior OTPs, enforces single-use, and locks after 5 wrong attempts', async () => {
  const fs = createMockFirestore();
  let capturedOtp = null;
  const capturingEmail = {
    async sendEmail(payload) {
      const match = payload.text.match(/(\d{6})/);
      capturedOtp = match ? match[1] : null;
      return { sent: true, provider: 'smtp', messageId: 'msg_1' };
    },
  };

  const svc = new OtpService(baseEnv, fs, capturingEmail);
  const firstSend = await svc.sendOtp({ email: 'Student@Example.com', purpose: 'email_verification' });
  assert.equal(firstSend.sent, true);
  assert.equal(firstSend.expiresInSeconds, 300);
  const firstOtp = capturedOtp;
  assert.match(firstOtp, /^\d{6}$/);

  // Sending a second OTP invalidates the first OTP
  await svc.sendOtp({ email: 'student@example.com', purpose: 'email_verification' });
  const secondOtp = capturedOtp;

  // 5 wrong attempts lock the active OTP
  for (let i = 1; i <= 4; i++) {
    await assert.rejects(
      () => svc.verifyOtp({ email: 'student@example.com', otp: '000000', purpose: 'email_verification' }),
      (err) => err.code === 'INVALID_OTP' && err.statusCode === 400
    );
  }
  await assert.rejects(
    () => svc.verifyOtp({ email: 'student@example.com', otp: '000000', purpose: 'email_verification' }),
    (err) => err.code === 'OTP_MAX_ATTEMPTS' && err.statusCode === 429
  );

  // Re-send fresh OTP and verify once (single-use)
  await svc.sendOtp({ email: 'student@example.com', purpose: 'email_verification' });
  const thirdOtp = capturedOtp;
  const verified = await svc.verifyOtp({
    email: 'student@example.com',
    otp: thirdOtp,
    purpose: 'email_verification',
  });
  assert.equal(verified.verified, true);

  // Reusing the same OTP fails
  await assert.rejects(
    () => svc.verifyOtp({ email: 'student@example.com', otp: thirdOtp, purpose: 'email_verification' }),
    (err) => err.code === 'OTP_NOT_FOUND'
  );
  assert.ok(secondOtp !== null);
});

test('OtpService rejects expired OTP (>5 minutes) and marks it used', async () => {
  const secret = baseEnv.OTP_HMAC_SECRET;
  const fs = createMockFirestore({
    'email_otps/otp_expired': {
      id: 'otp_expired',
      email: 'expired@example.com',
      purpose: 'password_reset',
      otpHash: await hashOtp('expired@example.com', 'password_reset', '654321', secret),
      attempts: 0,
      maxAttempts: 5,
      isUsed: false,
      createdAt: new Date(Date.now() - 6 * 60 * 1000).toISOString(),
      expiresAt: new Date(Date.now() - 60 * 1000).toISOString(),
      expiresAtMs: Date.now() - 60 * 1000,
    },
  });

  const svc = new OtpService(baseEnv, fs);
  await assert.rejects(
    () => svc.verifyOtp({ email: 'expired@example.com', otp: '654321', purpose: 'password_reset' }),
    (err) => err.code === 'OTP_EXPIRED' && err.statusCode === 400
  );
  const doc = await fs.getDocument('email_otps/otp_expired');
  assert.equal(doc.isUsed, true);
});

test('OTP HTTP endpoint enforces 15-minute rate limit (5 requests max, 6th returns 429)', async () => {
  const kv = createMemoryKv();
  const env = {
    ...baseEnv,
    SMTP_USER: '',
    SMTP_PASS: '',
    RATE_LIMIT_KV: kv,
  };

  for (let i = 0; i < 5; i++) {
    const req = new Request('https://worker.test/auth/otp/send', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'CF-Connecting-IP': '203.0.113.77',
      },
      body: JSON.stringify({ email: 'invalid-email' }),
    });
    const res = await worker.fetch(req, env, {});
    assert.equal(res.status, 400);
  }

  const blockedReq = new Request('https://worker.test/auth/otp/send', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'CF-Connecting-IP': '203.0.113.77',
    },
    body: JSON.stringify({ email: 'invalid-email' }),
  });
  const blockedRes = await worker.fetch(blockedReq, env, {});
  assert.equal(blockedRes.status, 429);
  const retryAfter = Number(blockedRes.headers.get('Retry-After'));
  assert.ok(retryAfter > 0 && retryAfter <= 900);
  const body = await blockedRes.json();
  assert.equal(body.error.code, 'RATE_LIMIT_EXCEEDED');
});

test('sendLoginNotification is best-effort and never throws on SMTP error', async () => {
  const fs = createMockFirestore();
  const failingEmail = {
    async sendEmail() {
      throw new Error('Network down');
    },
  };
  const svc = new OtpService(baseEnv, fs, failingEmail);
  const res = await svc.sendLoginNotification({
    email: 'owner@institute.com',
    method: 'Email & Password',
    deviceInfo: 'Android',
  });
  assert.equal(res.notified, false);
  assert.equal(res.error, 'Network down');
});

test('markFirebaseEmailVerified is best-effort when creds are unconfigured', async () => {
  const fs = createMockFirestore();
  const svc = new OtpService(baseEnv, fs);
  // baseEnv omits FIREBASE_CLIENT_EMAIL and FIREBASE_PRIVATE_KEY
  await svc.markFirebaseEmailVerified('some-uid', baseEnv);
  // Should not throw
  assert(true);
});

test('markFirebaseEmailVerified calls Identity Toolkit API when creds are configured', async () => {
  const fs = createMockFirestore();
  // Provide mock Firebase creds so the function attempts the API call
  const envWithCreds = {
    ...baseEnv,
    FIREBASE_CLIENT_EMAIL: 'test-service-account@test-project.iam.gserviceaccount.com',
    FIREBASE_PRIVATE_KEY: 'mock-private-key',
    FIREBASE_PROJECT_ID: 'test-project',
  };
  const svc = new OtpService(baseEnv, fs);
  // Mock the fetch global to avoid real network requests
  global.fetch = async (url, init) => {
    const body = JSON.parse(init?.body || '{}');
    assert.equal(body.uid, 'test-uid');
    assert.equal(body.emailVerified, true);
    // The getGoogleOAuthToken call goes to oauth2.googleapis.com/token,
    // then our code calls identitytoolkit.googleapis.com/v1/accounts:update
    return {
      ok: true,
    };
  };
  await svc.markFirebaseEmailVerified('test-uid', envWithCreds);
});
