import { Env } from '../config';
import { FirestoreClient } from '../firebase/firestore';
import { AppError } from '../utils/errors';
import { timingSafeEqualStrings } from '../subscription/payment-service';
import { getGoogleOAuthToken } from '../firebase/oauth';
import {
  EmailService,
  buildLoginNotificationTemplate,
  buildOtpEmailTemplate,
} from '../services/email-service';

export const OTP_EXPIRY_MS = 5 * 60 * 1000; // 5 minutes
export const OTP_RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000; // 15 minutes
export const OTP_MAX_ATTEMPTS = 5;

export type OtpPurpose = 'email_verification' | 'password_reset' | 'login_verification';

const VALID_PURPOSES: ReadonlySet<string> = new Set([
  'email_verification',
  'password_reset',
  'login_verification',
]);

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

interface OtpDocument extends Record<string, unknown> {
  id: string;
  email: string;
  purpose: string;
  userId?: string | null;
  otpHash: string;
  attempts: number;
  maxAttempts: number;
  isUsed: boolean;
  createdAt: string;
  expiresAt: string;
  expiresAtMs: number;
  verifiedAt?: string;
  invalidatedAt?: string;
  expiredAt?: string;
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function validateOtpPurpose(purpose?: string): OtpPurpose {
  const normalized = (purpose || 'email_verification').trim();
  if (!VALID_PURPOSES.has(normalized)) {
    throw new AppError(
      'Invalid OTP purpose. Allowed: email_verification, password_reset, login_verification',
      400,
      'INVALID_OTP_PURPOSE'
    );
  }
  return normalized as OtpPurpose;
}

/**
 * Generates a cryptographically secure 6-digit numeric OTP without modulo bias.
 */
export function generateNumericOtp(digits = 6): string {
  const modulus = 10 ** digits;
  const maxUnbiased = Math.floor(0x100000000 / modulus) * modulus;
  const buf = new Uint32Array(1);
  while (true) {
    crypto.getRandomValues(buf);
    if (buf[0] < maxUnbiased) {
      return (buf[0] % modulus).toString().padStart(digits, '0');
    }
  }
}

export async function hashOtp(
  email: string,
  purpose: OtpPurpose,
  otp: string,
  secret: string
): Promise<string> {
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const message = `${normalizeEmail(email)}:${purpose}:${otp.trim()}`;
  const sigBuffer = await crypto.subtle.sign('HMAC', key, encoder.encode(message));
  return Array.from(new Uint8Array(sigBuffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export class OtpService {
  private env: Env;
  private firestore: FirestoreClient;
  private emailService: EmailService;

  constructor(env: Env, firestore: FirestoreClient, emailService?: EmailService) {
    this.env = env;
    this.firestore = firestore;
    this.emailService = emailService || new EmailService(env);
  }

  private getHmacSecret(): string {
    const secret = this.env.OTP_HMAC_SECRET?.trim();
    if (secret && secret.length > 0) {
      return secret;
    }
    // Fallback chain ONLY allowed in test/development environments
    const isTestOrDevEnv =
      !this.env ||
      this.env.ENVIRONMENT === 'test' ||
      this.env.ENVIRONMENT === 'development' ||
      this.env.FIREBASE_PROJECT_ID === 'test-project-id';
    if (isTestOrDevEnv) {
      return (
        this.env.LICENSE_SIGNING_SECRET?.trim() ||
        'ryubreed-otp-hmac-fallback-secret'
      );
    }
    // Production: require OTP_HMAC_SECRET with sufficient entropy
    const prodSecret = this.env.OTP_HMAC_SECRET?.trim();
    if (!prodSecret || prodSecret.length < 32) {
      throw new Error(
        'SECURITY_CONFIG_ERROR: OTP_HMAC_SECRET (min 32 chars) is required in production. Set OTP_HMAC_SECRET in environment secrets.'
      );
    }
    return prodSecret;
  }

  async sendOtp(params: {
    email: string;
    purpose?: string;
    userId?: string | null;
  }): Promise<{
    sent: boolean;
    email: string;
    purpose: OtpPurpose;
    expiresInSeconds: number;
    expiresAt: string;
    skippedEmail?: boolean;
  }> {
    if (!params.email || !EMAIL_REGEX.test(params.email.trim())) {
      throw new AppError('A valid email address is required', 400, 'INVALID_EMAIL');
    }

    const email = normalizeEmail(params.email);
    const purpose = validateOtpPurpose(params.purpose);
    const otp = generateNumericOtp(6);
    const otpHash = await hashOtp(email, purpose, otp, this.getHmacSecret());

    // 1. Send email BEFORE invalidating prior unused OTPs so transient email failures
    //    do not lock the user out of an already-delivered valid code.
    const template = buildOtpEmailTemplate({
      otp,
      purpose,
      expiryMinutes: Math.round(OTP_EXPIRY_MS / 60000),
    });
    const emailResult = await this.emailService.sendEmail({
      to: email,
      subject: template.subject,
      html: template.html,
      text: template.text,
    });

    if (!emailResult.sent) {
      throw new AppError(
        emailResult.error || 'Failed to deliver verification email',
        502,
        'EMAIL_DELIVERY_FAILED'
      );
    }

    const nowMs = Date.now();
    const nowIso = new Date(nowMs).toISOString();
    const expiresAtMs = nowMs + OTP_EXPIRY_MS;
    const expiresAt = new Date(expiresAtMs).toISOString();

    // 2. Invalidate prior unused OTPs for the same email + purpose.
    // Single-field query avoids requiring a Firestore composite index.
    const existing = await this.firestore.runQuery(
      'email_otps',
      [{ field: 'email', op: 'EQUAL', value: email }],
      50
    );

    const priorSamePurpose = existing.filter(
      (doc) =>
        doc.isUsed === false &&
        String(doc.purpose || '') === purpose &&
        typeof doc.id === 'string'
    );

    if (priorSamePurpose.length > 0) {
      await Promise.all(
        priorSamePurpose.map((doc) =>
          this.firestore.setDocument(
            `email_otps/${String(doc.id)}`,
            {
              isUsed: true,
              invalidatedAt: nowIso,
            },
            true
          )
        )
      );
    }

    // 3. Persist the new hashed OTP with strict 5-minute expiry.
    const docId = `otp_${crypto.randomUUID()}`;
    const newOtpDoc: OtpDocument = {
      id: docId,
      email,
      purpose,
      userId: params.userId || null,
      otpHash,
      attempts: 0,
      maxAttempts: OTP_MAX_ATTEMPTS,
      isUsed: false,
      createdAt: nowIso,
      expiresAt,
      expiresAtMs,
    };

    await this.firestore.setDocument(`email_otps/${docId}`, newOtpDoc, false);

    return {
      sent: true,
      email,
      purpose,
      expiresInSeconds: Math.round(OTP_EXPIRY_MS / 1000),
      expiresAt,
      ...(emailResult.skipped ? { skippedEmail: true } : {}),
    };
  }

  async verifyOtp(params: {
    email: string;
    otp: string;
    purpose?: string;
    userId?: string | null;
  }): Promise<{
    verified: boolean;
    email: string;
    purpose: OtpPurpose;
    verifiedAt: string;
  }> {
    if (!params.email || !EMAIL_REGEX.test(params.email.trim())) {
      throw new AppError('A valid email address is required', 400, 'INVALID_EMAIL');
    }

    const email = normalizeEmail(params.email);
    const purpose = validateOtpPurpose(params.purpose);
    const otp = (params.otp || '').trim();

    if (!/^\d{6}$/.test(otp)) {
      throw new AppError('OTP must be a 6-digit numeric code', 400, 'INVALID_OTP_FORMAT');
    }

    const records = await this.firestore.runQuery(
      'email_otps',
      [{ field: 'email', op: 'EQUAL', value: email }],
      50
    );

    const candidates = records
      .filter((doc) => doc.isUsed === false && String(doc.purpose || '') === purpose)
      .sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));

    if (candidates.length === 0) {
      throw new AppError('No active OTP found. Please request a new code.', 400, 'OTP_NOT_FOUND');
    }

    const latest = candidates[0];
    const docId = String(latest.id || '');
    const nowMs = Date.now();
    const nowIso = new Date(nowMs).toISOString();

    const expiresAtMs =
      typeof latest.expiresAtMs === 'number'
        ? latest.expiresAtMs
        : Date.parse(String(latest.expiresAt || ''));

    if (!Number.isFinite(expiresAtMs) || nowMs > expiresAtMs) {
      if (docId) {
        await this.firestore.setDocument(`email_otps/${docId}`, {
          isUsed: true,
          expiredAt: nowIso,
        });
      }
      throw new AppError('OTP has expired. Please request a new code.', 400, 'OTP_EXPIRED');
    }

    const currentAttempts = typeof latest.attempts === 'number' ? latest.attempts : 0;
    const maxAttempts = typeof latest.maxAttempts === 'number' ? latest.maxAttempts : OTP_MAX_ATTEMPTS;

    if (currentAttempts >= maxAttempts) {
      if (docId) {
        await this.firestore.setDocument(`email_otps/${docId}`, { isUsed: true });
      }
      throw new AppError(
        'Maximum OTP attempts exceeded. Please request a new code.',
        429,
        'OTP_MAX_ATTEMPTS'
      );
    }

    const expectedHash = await hashOtp(email, purpose, otp, this.getHmacSecret());
    const storedHash = String(latest.otpHash || '');
    const isValid = timingSafeEqualStrings(expectedHash, storedHash);

    if (!isValid) {
      const nextAttempts = currentAttempts + 1;
      const locked = nextAttempts >= maxAttempts;
      if (docId) {
        await this.firestore.setDocument(`email_otps/${docId}`, {
          attempts: nextAttempts,
          ...(locked ? { isUsed: true } : {}),
        });
      }
      if (locked) {
        throw new AppError(
          'Maximum OTP attempts exceeded. Please request a new code.',
          429,
          'OTP_MAX_ATTEMPTS'
        );
      }
      throw new AppError(
        `Invalid OTP code. ${maxAttempts - nextAttempts} attempt(s) remaining.`,
        400,
        'INVALID_OTP'
      );
    }

    if (docId) {
      await this.firestore.setDocument(`email_otps/${docId}`, {
        isUsed: true,
        verifiedAt: nowIso,
      });
    }

    const targetUid =
      typeof latest.userId === 'string' && latest.userId
        ? latest.userId
        : params.userId || null;

    if (purpose === 'email_verification' && targetUid) {
      await this.firestore
        .setDocument(`institutes/${targetUid}`, {
          emailOtpVerifiedAt: nowIso,
          updatedAt: nowIso,
        })
        .catch(() => null);
      await this.markFirebaseEmailVerified(targetUid, this.env);
    }

    return {
      verified: true,
      email,
      purpose,
      verifiedAt: nowIso,
    };
  }

  /**
   * Mark the Firebase Auth user as emailVerified=true via the Identity Toolkit
   * Auth Admin REST API using a Google OAuth2 service account token.
   * Best-effort: if Firebase credentials (FIREBASE_CLIENT_EMAIL,
   * FIREBASE_PRIVATE_KEY) are unconfigured, logs a warning and returns silently
   * (useful for unit tests that don't have real Firebase creds).
   */
  async markFirebaseEmailVerified(uid: string, env: Env): Promise<void> {
    // Best-effort: if service account credentials are missing, skip silently.
    if (!env.FIREBASE_CLIENT_EMAIL || !env.FIREBASE_PRIVATE_KEY) {
      console.warn(
        `[OtpService] markFirebaseEmailVerified skipped: missing FIREBASE_CLIENT_EMAIL or FIREBASE_PRIVATE_KEY env vars`
      );
      return;
    }
    try {
      const accessToken = await getGoogleOAuthToken(env, [
        'https://www.googleapis.com/auth/identitytoolkit',
      ]);
      const projectId = (env.FIREBASE_PROJECT_ID || '').trim();
      const updateUrl = projectId
        ? `https://identitytoolkit.googleapis.com/v1/projects/${projectId}/accounts:update`
        : 'https://identitytoolkit.googleapis.com/v1/accounts:update';
      const res = await fetch(updateUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({
          localId: uid,
          emailVerified: true,
        }),
      });
      if (!res.ok) {
        const errorBody = await res.text();
        console.warn(
          `[OtpService] markFirebaseEmailVerified failed for uid=${uid}: HTTP ${res.status} ${errorBody}`
        );
        // Non-fatal: we don't want OTP verification to fail just because
        // the Firebase update couldn't complete. The OTP itself was verified
        // successfully on our side.
      } else {
        console.info(
          `[OtpService] markFirebaseEmailVerified succeeded for uid=${uid}`
        );
      }
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : 'Unknown error';
      console.warn(
        `[OtpService] markFirebaseEmailVerified exception for uid=${uid}: ${message}`
      );
    }
  }

  /**
   * Best-effort login notification email. Never throws so email delivery issues
   * do not block user authentication.
   */
  async sendLoginNotification(params: {
    email: string;
    method?: string;
    deviceInfo?: string;
    ipAddress?: string;
  }): Promise<{ notified: boolean; skipped?: boolean; error?: string }> {
    if (!params.email || !EMAIL_REGEX.test(params.email.trim())) {
      return { notified: false, error: 'Invalid email address' };
    }

    const email = normalizeEmail(params.email);
    const timestampIso = new Date().toISOString();
    const template = buildLoginNotificationTemplate({
      email,
      timestampIso,
      method: params.method,
      deviceInfo: params.deviceInfo,
      ipAddress: params.ipAddress,
    });

    try {
      const result = await this.emailService.sendEmail({
        to: email,
        subject: template.subject,
        html: template.html,
        text: template.text,
      });
      if (!result.sent) {
        console.warn(`[OtpService] Login notification failed for ${email}: ${result.error}`);
        return { notified: false, error: result.error };
      }
      return {
        notified: true,
        ...(result.skipped ? { skipped: true } : {}),
      };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Unknown email error';
      console.warn(`[OtpService] Login notification exception for ${email}: ${message}`);
      return { notified: false, error: message };
    }
  }
}

