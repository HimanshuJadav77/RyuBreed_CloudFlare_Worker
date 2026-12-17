// AUTO-GENERATED FROM src/**/*.ts via `npm run build` — DO NOT EDIT DIRECTLY

// === src/config.ts ===
const SCREEN_KEYS = [
    'dashboard',
    'students',
    'batches',
    'attendance',
    'fees',
    'academics',
    'notices',
    'reports',
    'staff',
    'scheduling',
    'settings',
];
const FEATURE_KEYS = [
    'cloudSync',
    'multiDevice',
    'feeStructures',
    'pdfReceipts',
    'homework',
    'tests',
    'studyMaterials',
    'lessonPlans',
    'whatsappReports',
    'advancedPdfReports',
    'studentIdCards',
    'meritCertificates',
];
const DEFAULT_TRIAL_DAYS = 7;
const DEFAULT_DAILY_BACKUP_RESTORE_LIMIT = 3;
/**
 * Restricted entitlement profile applied whenever an institute is unsubscribed,
 * expired, revoked, or cancelled. Never grants a permanent free plan.
 */
const RESTRICTED_ENTITLEMENTS = {
    quotas: {
        maxStudents: 0,
        maxBatches: 0,
        maxStaff: 0,
        dailyBackupRestoreLimit: 0,
    },
    screenPermissions: {
        dashboard: 'read_only',
        students: 'read_only',
        batches: 'read_only',
        attendance: 'read_only',
        fees: 'read_only',
        academics: 'locked',
        notices: 'locked',
        reports: 'locked',
        staff: 'locked',
        scheduling: 'locked',
        settings: 'full',
    },
    featurePermissions: {
        cloudSync: 'locked',
        multiDevice: 'locked',
        feeStructures: 'locked',
        pdfReceipts: 'locked',
        homework: 'locked',
        tests: 'locked',
        studyMaterials: 'locked',
        lessonPlans: 'locked',
        whatsappReports: 'locked',
        advancedPdfReports: 'locked',
        studentIdCards: 'locked',
        meritCertificates: 'locked',
    },
};
/**
 * Initial database seed catalog used ONLY when Firestore `system_config/plans`
 * has not been initialized yet. Runtime authorization and pricing always read
 * dynamically from the resolved plan object rather than hardcoded tier checks.
 */
/**
 * Validates production environment configuration and fails closed with SECURITY_CONFIG_ERROR
 * if required secrets are missing. This is called on every request for defense-in-depth.
 */
function validateProductionConfig(env) {
    const isProduction = env.ENVIRONMENT === 'production';
    if (!isProduction)
        return;
    // 1. RATE_LIMIT_KV binding required when REQUIRE_RATE_LIMIT_KV === 'true'
    const requireRateLimitKv = String(env.REQUIRE_RATE_LIMIT_KV || '').toLowerCase() === 'true';
    if (requireRateLimitKv && !env.RATE_LIMIT_KV) {
        throw new Error('SECURITY_CONFIG_ERROR: RATE_LIMIT_KV binding is required in production when REQUIRE_RATE_LIMIT_KV=true. Configure a KV namespace for rate limiting.');
    }
    // 2. OTP_HMAC_SECRET required for OTP security
    if (!env.OTP_HMAC_SECRET || env.OTP_HMAC_SECRET.trim().length === 0) {
        throw new Error('SECURITY_CONFIG_ERROR: OTP_HMAC_SECRET is required in production. Set a strong HMAC secret for OTP token signing.');
    }
    // 3. LICENSE_SIGNING_PRIVATE_KEY required for license signing
    if (!env.LICENSE_SIGNING_PRIVATE_KEY || env.LICENSE_SIGNING_PRIVATE_KEY.trim().length === 0) {
        throw new Error('SECURITY_CONFIG_ERROR: LICENSE_SIGNING_PRIVATE_KEY is required in production. Set LICENSE_SIGNING_PRIVATE_KEY (Ed25519 PKCS#8) in environment secrets.');
    }
}
const SUBSCRIPTION_PLANS = [
    {
        id: 'core99',
        version: 1,
        name: 'Core Plan',
        description: 'Essential cloud operations for growing coaching institutes',
        price: 99,
        annualPrice: 948,
        priceINR: 99,
        annualPriceINR: 948,
        currency: 'INR',
        currencySymbol: '₹',
        durationDays: 30,
        isActive: true,
        archived: false,
        isTrialDefault: false,
        displayOrder: 1,
        badgeText: 'STARTER',
        quotas: {
            maxStudents: 150,
            maxBatches: 10,
            maxStaff: 5,
            dailyBackupRestoreLimit: DEFAULT_DAILY_BACKUP_RESTORE_LIMIT,
        },
        features: [
            'Up to 150 Students',
            'Up to 10 Batches',
            'Up to 5 Staff Members',
            'Attendance & Fee Tracking',
            'Cloud Sync & Multi-Device Access',
            'Basic PDF Receipts',
        ],
        screenPermissions: {
            dashboard: 'full',
            students: 'full',
            batches: 'full',
            attendance: 'full',
            fees: 'full',
            academics: 'locked',
            notices: 'full',
            reports: 'read_only',
            staff: 'full',
            scheduling: 'full',
            settings: 'full',
        },
        featurePermissions: {
            cloudSync: 'full',
            multiDevice: 'full',
            feeStructures: 'full',
            pdfReceipts: 'full',
            homework: 'locked',
            tests: 'locked',
            studyMaterials: 'locked',
            lessonPlans: 'locked',
            whatsappReports: 'locked',
            advancedPdfReports: 'locked',
            studentIdCards: 'locked',
            meritCertificates: 'locked',
        },
    },
    {
        id: 'smart199',
        version: 1,
        name: 'Smart Plan',
        description: 'Unlimited scale with full academics, WhatsApp & analytics suite',
        price: 199,
        annualPrice: 1908,
        priceINR: 199,
        annualPriceINR: 1908,
        currency: 'INR',
        currencySymbol: '₹',
        durationDays: 30,
        isActive: true,
        archived: false,
        isTrialDefault: true,
        displayOrder: 2,
        badgeText: 'POPULAR',
        quotas: {
            maxStudents: -1,
            maxBatches: -1,
            maxStaff: -1,
            dailyBackupRestoreLimit: DEFAULT_DAILY_BACKUP_RESTORE_LIMIT,
        },
        features: [
            'Unlimited Students, Batches & Staff',
            'Full Academics Hub (Homework & Tests)',
            'Study Materials & Lesson Plans',
            'Automated WhatsApp Reports & Queue',
            'Graphical Performance PDF Reports',
            'Student ID Cards & Merit Certificates',
        ],
        screenPermissions: {
            dashboard: 'full',
            students: 'full',
            batches: 'full',
            attendance: 'full',
            fees: 'full',
            academics: 'full',
            notices: 'full',
            reports: 'full',
            staff: 'full',
            scheduling: 'full',
            settings: 'full',
        },
        featurePermissions: {
            cloudSync: 'full',
            multiDevice: 'full',
            feeStructures: 'full',
            pdfReceipts: 'full',
            homework: 'full',
            tests: 'full',
            studyMaterials: 'full',
            lessonPlans: 'full',
            whatsappReports: 'full',
            advancedPdfReports: 'full',
            studentIdCards: 'full',
            meritCertificates: 'full',
        },
    },
];

// === src/utils/errors.ts ===
class AppError extends Error {
    statusCode;
    code;
    constructor(message, statusCode = 400, code = 'BAD_REQUEST') {
        super(message);
        this.name = 'AppError';
        this.statusCode = statusCode;
        this.code = code;
    }
}
class UnauthorizedError extends AppError {
    constructor(message = 'Unauthorized') {
        super(message, 401, 'UNAUTHORIZED');
    }
}
class ForbiddenError extends AppError {
    constructor(message = 'Forbidden: Access denied') {
        super(message, 403, 'FORBIDDEN');
    }
}
class NotFoundError extends AppError {
    constructor(message = 'Resource not found') {
        super(message, 404, 'NOT_FOUND');
    }
}
class ConflictError extends AppError {
    constructor(message = 'Conflict detected') {
        super(message, 409, 'CONFLICT');
    }
}

// === src/utils/dates.ts ===
function nowUtc() {
    return new Date();
}
function nowIso() {
    return new Date().toISOString();
}
function addDays(date, days) {
    return new Date(date.getTime() + Math.round(days * 86400000));
}
function isPast(date) {
    return date.getTime() <= Date.now();
}
function remainingDays(expiryDate) {
    const diffMs = expiryDate.getTime() - Date.now();
    if (diffMs <= 0)
        return 0;
    return Math.ceil(diffMs / (1000 * 60 * 60 * 24));
}

// === src/utils/response.ts ===
/**
 * Resolves CORS authorization for incoming requests.
 *
 * Rules:
 * 1. Mobile apps (Android/iOS) and server-to-server requests do not send an Origin header.
 *    These non-browser requests are NEVER blocked by CORS.
 * 2. Browser requests supply an Origin header (e.g., https://academia.ryubreed.com).
 *    These must match ALLOWED_ORIGINS (comma-separated list).
 * 3. Wildcard '*' is strictly for local development and should not be used in production
 *    when authenticated browser sessions are active.
 */
function resolveCorsOrigin(request, allowedOriginsConfig) {
    const requestOrigin = request.headers.get('Origin');
    // Case 1: Non-browser client (Mobile app / Flutter native / Curl / Server-to-server)
    if (!requestOrigin) {
        return { isAllowed: true, allowOriginHeader: null };
    }
    const rawConfig = (allowedOriginsConfig || '').trim();
    const configured = rawConfig
        .split(',')
        .map((o) => o.trim().toLowerCase())
        .filter(Boolean);
    // If wild-card '*' configured (local development)
    if (configured.includes('*')) {
        return { isAllowed: true, allowOriginHeader: requestOrigin };
    }
    const reqLower = requestOrigin.toLowerCase();
    if (configured.includes(reqLower)) {
        return { isAllowed: true, allowOriginHeader: requestOrigin };
    }
    // Unauthorized browser origin
    return { isAllowed: false, allowOriginHeader: null };
}
function jsonResponse(data, status = 200, allowOriginHeader = null) {
    const headers = {
        'Content-Type': 'application/json',
        'X-Content-Type-Options': 'nosniff',
        'Strict-Transport-Security': 'max-age=31536000; includeSubDomains',
        'Referrer-Policy': 'strict-origin-when-cross-origin',
        'X-Frame-Options': 'DENY',
    };
    if (allowOriginHeader) {
        headers['Access-Control-Allow-Origin'] = allowOriginHeader;
        headers['Access-Control-Allow-Methods'] = 'GET, POST, PUT, DELETE, OPTIONS';
        headers['Access-Control-Allow-Headers'] = 'Content-Type, Authorization, X-Requested-With, X-Admin-Api-Key, Idempotency-Key';
        headers['Vary'] = 'Origin';
    }
    return new Response(JSON.stringify(data), {
        status,
        headers,
    });
}
function errorResponse(error, allowOriginHeader = null) {
    let status = 500;
    let message = 'Internal Server Error';
    let code = 'INTERNAL_ERROR';
    if (error && typeof error === 'object' && 'statusCode' in error) {
        const err = error;
        status = err.statusCode || 400;
        message = err.message || 'Error occurred';
        code = err.code || 'BAD_REQUEST';
    }
    else if (error instanceof Error) {
        message = error.message;
    }
    // Sanitize sensitive errors in production
    if (status >= 500) {
        console.error('Unhandled internal exception:', error);
        message = 'An unexpected server error occurred. Please contact support.';
    }
    return jsonResponse({
        success: false,
        error: {
            code,
            message,
        },
    }, status, allowOriginHeader);
}
function handleCors(request, allowedOriginsConfig) {
    const { isAllowed, allowOriginHeader } = resolveCorsOrigin(request, allowedOriginsConfig);
    if (!isAllowed) {
        return new Response(JSON.stringify({
            success: false,
            error: { code: 'FORBIDDEN', message: 'CORS origin not allowed' },
        }), {
            status: 403,
            headers: { 'Content-Type': 'application/json' },
        });
    }
    const headers = {
        'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Requested-With, X-Admin-Api-Key',
        'Access-Control-Max-Age': '86400',
    };
    if (allowOriginHeader) {
        headers['Access-Control-Allow-Origin'] = allowOriginHeader;
        headers['Vary'] = 'Origin';
    }
    return new Response(null, {
        status: 204,
        headers,
    });
}

// === src/utils/validation.ts ===
function assertRequiredString(value, fieldName) {
    if (typeof value !== 'string' || value.trim().length === 0) {
        throw new AppError(`Missing or invalid required field: ${fieldName}`, 400, 'INVALID_INPUT');
    }
    return value.trim();
}
function assertRequiredNumber(value, fieldName, min = 0) {
    if (typeof value !== 'number' || isNaN(value) || value < min) {
        throw new AppError(`Field ${fieldName} must be a number >= ${min}`, 400, 'INVALID_INPUT');
    }
    return value;
}
function safeString(value) {
    return typeof value === 'string' ? value.trim() : '';
}
/**
 * Reads and parses JSON request body with strict byte size limit enforcement.
 * Inspects Content-Length header AND enforces streamed byte limit chunk-by-chunk
 * to prevent memory exhaustion / DoS attacks from chunked streaming without headers.
 */
async function parseJsonBody(request, maxBytes = 1024 * 1024 // 1MB default
) {
    const contentLength = request.headers.get('content-length');
    if (contentLength && parseInt(contentLength, 10) > maxBytes) {
        throw new AppError('Request payload exceeds 1MB limit', 413, 'PAYLOAD_TOO_LARGE');
    }
    if (!request.body) {
        return {};
    }
    if (typeof request.body.getReader !== 'function') {
        return (await request.json().catch(() => ({})));
    }
    const reader = request.body.getReader();
    const chunks = [];
    let totalBytes = 0;
    try {
        while (true) {
            const { done, value } = await reader.read();
            if (done)
                break;
            if (value) {
                totalBytes += value.length;
                if (totalBytes > maxBytes) {
                    throw new AppError('Request payload exceeds 1MB limit', 413, 'PAYLOAD_TOO_LARGE');
                }
                chunks.push(value);
            }
        }
    }
    finally {
        reader.releaseLock();
    }
    if (chunks.length === 0) {
        return {};
    }
    const merged = new Uint8Array(totalBytes);
    let offset = 0;
    for (const chunk of chunks) {
        merged.set(chunk, offset);
        offset += chunk.length;
    }
    const text = new TextDecoder('utf-8').decode(merged);
    if (!text.trim()) {
        return {};
    }
    try {
        return JSON.parse(text);
    }
    catch (err) {
        if (err instanceof AppError)
            throw err;
        throw new AppError('Malformed JSON payload', 400, 'BAD_REQUEST');
    }
}

// === src/utils/rate-limiter.ts ===
const DEFAULT_LIMITS = {
    public: { maxRequests: 100, windowMs: 60 * 1000, keyPrefix: 'rl:pub:' }, // 100/min for public endpoints
    subscription: { maxRequests: 60, windowMs: 60 * 1000, keyPrefix: 'rl:sub:' }, // 60/min for subscription
    admin: { maxRequests: 30, windowMs: 60 * 1000, keyPrefix: 'rl:admin:' }, // 30/min for admin
    auth: { maxRequests: 10, windowMs: 60 * 1000, keyPrefix: 'rl:auth:' }, // 10/min for auth endpoints
    otp: { maxRequests: 5, windowMs: 15 * 60 * 1000, keyPrefix: 'rl:otp:' }, // 5 per 15 min for OTP endpoints
};
let memoryStore = new Map();
const MEMORY_STORE_MAX_SIZE = 10000;
function isProduction(env) {
    const envValue = String(env.ENVIRONMENT || '');
    const isProd = envValue === 'production' ||
        (env.FIREBASE_PROJECT_ID && env.FIREBASE_PROJECT_ID !== 'test-project-id' && envValue !== 'test' && envValue !== 'development');
    return Boolean(isProd);
}
/**
 * Creates a rate limiter middleware for Cloudflare Worker.
 * Uses KV namespace (via env.RATE_LIMIT_KV). In production, KV is REQUIRED.
 * In development/test, falls back to in-memory store if KV not configured.
 */
function createRateLimiter(env, category = 'public') {
    const config = DEFAULT_LIMITS[category];
    const kv = env.RATE_LIMIT_KV;
    const prod = isProduction(env);
    const requireKv = prod && String(env.REQUIRE_RATE_LIMIT_KV || '').toLowerCase() === 'true';
    if (requireKv && !kv) {
        throw new Error('SECURITY_CONFIG_ERROR: RATE_LIMIT_KV binding is required in production. Configure a KV namespace for rate limiting.');
    }
    return async function rateLimit(request, getKey) {
        const key = config.keyPrefix + getKey(request);
        const now = Date.now();
        const windowStart = now - config.windowMs;
        let info;
        if (kv) {
            try {
                const stored = await kv.get(key, { type: 'json' });
                if (stored && stored.resetTime > now) {
                    info = stored;
                }
            }
            catch (e) {
                console.warn('Rate limiter KV read failed:', e);
                if (requireKv)
                    throw e;
            }
        }
        else {
            info = memoryStore.get(key);
            if (info && info.resetTime <= now) {
                info = undefined;
            }
        }
        if (!info) {
            info = { count: 0, resetTime: now + config.windowMs };
        }
        info.count++;
        const allowed = info.count <= config.maxRequests;
        const remaining = Math.max(0, config.maxRequests - info.count);
        const retryAfter = allowed ? undefined : Math.ceil((info.resetTime - now) / 1000);
        const headers = {
            'X-RateLimit-Limit': config.maxRequests.toString(),
            'X-RateLimit-Remaining': remaining.toString(),
            'X-RateLimit-Reset': Math.ceil(info.resetTime / 1000).toString(),
        };
        if (!allowed) {
            headers['Retry-After'] = retryAfter.toString();
        }
        // Store updated info
        if (kv) {
            try {
                await kv.put(key, JSON.stringify(info), { expirationTtl: Math.ceil(config.windowMs / 1000) + 10 });
            }
            catch (e) {
                console.warn('Rate limiter KV write failed:', e);
                if (requireKv)
                    throw e;
            }
        }
        else {
            // Clean up old entries if memory store too large
            if (memoryStore.size > MEMORY_STORE_MAX_SIZE) {
                const cutoff = now - config.windowMs;
                for (const [k, v] of memoryStore.entries()) {
                    if (v.resetTime < cutoff) {
                        memoryStore.delete(k);
                    }
                }
                // If still too large, clear oldest half
                if (memoryStore.size > MEMORY_STORE_MAX_SIZE) {
                    const entries = Array.from(memoryStore.entries());
                    entries.sort((a, b) => a[1].resetTime - b[1].resetTime);
                    const toDelete = entries.slice(0, Math.floor(entries.length / 2));
                    for (const [k] of toDelete) {
                        memoryStore.delete(k);
                    }
                }
            }
            memoryStore.set(key, info);
        }
        return { allowed, headers, retryAfter };
    };
}
/**
 * Default key extractors
 */
const rateLimitKeys = {
    byIp: (request) => {
        // Cloudflare sets CF-Connecting-IP header
        const ip = request.headers.get('CF-Connecting-IP') ||
            request.headers.get('X-Forwarded-For')?.split(',')[0]?.trim() ||
            'unknown';
        return ip;
    },
    byUserId: (request) => {
        const auth = request.headers.get('Authorization');
        if (auth?.startsWith('Bearer ')) {
            const token = auth.slice(7).trim();
            const parts = token.split('.');
            if (parts.length === 3 && parts[1]) {
                try {
                    let b64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
                    while (b64.length % 4)
                        b64 += '=';
                    const payload = JSON.parse(atob(b64));
                    const sub = typeof payload.sub === 'string'
                        ? payload.sub
                        : (typeof payload.user_id === 'string' ? payload.user_id : '');
                    if (sub) {
                        return 'uid:' + sub;
                    }
                }
                catch {
                    // Fall through to signature suffix + IP isolation
                }
            }
            return 'tok:' + token.slice(-16) + ':' + rateLimitKeys.byIp(request);
        }
        return rateLimitKeys.byIp(request);
    },
    byVerifiedUid: (uid) => {
        return `uid:${uid}`;
    },
    byInstituteId: (request, instituteId) => {
        if (instituteId) {
            return `inst:${instituteId}`;
        }
        return rateLimitKeys.byIp(request);
    },
};

// === src/firebase/oauth.ts ===
const accessTokenCache = new Map();
const privateKeyCache = new Map();
const DEFAULT_GOOGLE_SCOPES = [
    'https://www.googleapis.com/auth/datastore',
    'https://www.googleapis.com/auth/firebase.messaging',
    'https://www.googleapis.com/auth/identitytoolkit',
];
function base64UrlEncode(bytes) {
    let binary = '';
    for (let i = 0; i < bytes.length; i++) {
        binary += String.fromCharCode(bytes[i]);
    }
    return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function stringToBase64Url(str) {
    return base64UrlEncode(new TextEncoder().encode(str));
}
function pemToBinary(pem) {
    const cleanPem = pem
        .replace(/-----BEGIN PRIVATE KEY-----/g, '')
        .replace(/-----END PRIVATE KEY-----/g, '')
        .replace(/\\n/g, '')
        .replace(/\s+/g, '');
    const binaryString = atob(cleanPem);
    const bytes = new Uint8Array(binaryString.length);
    for (let i = 0; i < binaryString.length; i++) {
        bytes[i] = binaryString.charCodeAt(i);
    }
    return bytes;
}
async function getPrivateKey(pem) {
    const existing = privateKeyCache.get(pem);
    if (existing)
        return existing;
    try {
        const der = pemToBinary(pem);
        const key = await crypto.subtle.importKey('pkcs8', der, {
            name: 'RSASSA-PKCS1-v1_5',
            hash: 'SHA-256',
        }, false, ['sign']);
        privateKeyCache.set(pem, key);
        return key;
    }
    catch (err) {
        throw new AppError(`Failed to parse service-account private key: ${err instanceof Error ? err.message : String(err)}`, 500, 'INVALID_CREDENTIALS');
    }
}
async function getGoogleOAuthToken(env, scopes = DEFAULT_GOOGLE_SCOPES) {
    const now = Date.now();
    const normalizedScopes = [...new Set(scopes)].sort();
    const cacheKey = `${env.FIREBASE_CLIENT_EMAIL || ''}:${normalizedScopes.join(' ')}`;
    const cached = accessTokenCache.get(cacheKey);
    if (cached && cached.expiresAt > now + 60000) {
        return cached.token;
    }
    if (!env.FIREBASE_CLIENT_EMAIL || !env.FIREBASE_PRIVATE_KEY) {
        throw new AppError('Missing FIREBASE_CLIENT_EMAIL or FIREBASE_PRIVATE_KEY environment variables.', 500, 'CONFIGURATION_ERROR');
    }
    const nowSec = Math.floor(now / 1000);
    const header = { alg: 'RS256', typ: 'JWT' };
    const payload = {
        iss: env.FIREBASE_CLIENT_EMAIL,
        scope: normalizedScopes.join(' '),
        aud: 'https://oauth2.googleapis.com/token',
        exp: nowSec + 3600,
        iat: nowSec,
    };
    const headerB64 = stringToBase64Url(JSON.stringify(header));
    const payloadB64 = stringToBase64Url(JSON.stringify(payload));
    const dataToSign = new TextEncoder().encode(`${headerB64}.${payloadB64}`);
    const privateKey = await getPrivateKey(env.FIREBASE_PRIVATE_KEY);
    const signatureBytes = new Uint8Array(await crypto.subtle.sign({ name: 'RSASSA-PKCS1-v1_5' }, privateKey, dataToSign));
    const signatureB64 = base64UrlEncode(signatureBytes);
    const assertion = `${headerB64}.${payloadB64}.${signatureB64}`;
    const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
            grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
            assertion,
        }),
    });
    if (!tokenRes.ok) {
        const errorBody = await tokenRes.text();
        console.error('Google OAuth token error response:', errorBody);
        throw new AppError('Failed to obtain Google OAuth access token', 500, 'OAUTH_FAILED');
    }
    const tokenData = (await tokenRes.json());
    accessTokenCache.set(cacheKey, {
        token: tokenData.access_token,
        expiresAt: now + (tokenData.expires_in - 120) * 1000,
    });
    return tokenData.access_token;
}

// === src/firebase/fcm.ts ===
function buildFcmMessage(payload) {
    return {
        message: {
            token: payload.token,
            notification: {
                title: payload.title,
                body: payload.body,
                ...(payload.imageUrl ? { image: payload.imageUrl } : {}),
            },
            data: payload.data || {},
            android: {
                priority: payload.priority || 'high',
                notification: {
                    channel_id: payload.channelId || 'subscription_alerts',
                    sound: payload.sound || 'default',
                    ...(payload.clickAction ? { click_action: payload.clickAction } : {}),
                },
            },
        },
    };
}
async function sendFcmNotification(env, payload) {
    const result = await sendFcmNotificationDetailed(env, payload);
    return result.success;
}
async function sendFcmNotificationDetailed(env, payload) {
    if (!payload.token || payload.token.trim().length === 0) {
        return { token: payload.token || '', success: false, error: 'EMPTY_TOKEN', permanentFailure: true };
    }
    if (String(env.ENVIRONMENT || '').toLowerCase() !== 'production' &&
        (env.DISABLE_EXTERNAL_FCM === '1' || Boolean(String(env.FIRESTORE_EMULATOR_HOST || '').trim()))) {
        return { token: payload.token, success: true, statusCode: 200 };
    }
    try {
        const accessToken = await getGoogleOAuthToken(env);
        const url = `https://fcm.googleapis.com/v1/projects/${env.FIREBASE_PROJECT_ID}/messages:send`;
        const res = await fetch(url, {
            method: 'POST',
            headers: {
                Authorization: `Bearer ${accessToken}`,
                'Content-Type': 'application/json',
            },
            body: JSON.stringify(buildFcmMessage(payload)),
        });
        if (!res.ok) {
            const err = await res.text();
            console.warn(`FCM send warning (${res.status}):`, err);
            const lower = err.toLowerCase();
            const permanentFailure = res.status === 404 ||
                res.status === 410 ||
                lower.includes('unregistered') ||
                (res.status === 400 && lower.includes('registration token'));
            const retryable = !permanentFailure && (res.status === 429 || res.status >= 500);
            return {
                token: payload.token,
                success: false,
                error: `FCM_${res.status}`,
                statusCode: res.status,
                permanentFailure,
                retryable,
            };
        }
        return { token: payload.token, success: true, statusCode: res.status };
    }
    catch (err) {
        console.error('FCM send exception:', err);
        return {
            token: payload.token,
            success: false,
            error: err instanceof Error ? err.message : String(err),
            retryable: true,
        };
    }
}
/**
 * Sends the same notification to many device tokens with bounded concurrency.
 * FCM's HTTP v1 endpoint accepts one token per request, so fan-out is capped to
 * keep Worker subrequest usage predictable for large institute audiences.
 */
async function sendFcmNotifications(env, tokens, notification, concurrency = 6) {
    const uniqueTokens = Array.from(new Set(tokens.map((t) => String(t || '').trim()).filter(Boolean)));
    const results = [];
    const safeConcurrency = Math.max(1, Math.min(concurrency, 20));
    for (let i = 0; i < uniqueTokens.length; i += safeConcurrency) {
        const batch = uniqueTokens.slice(i, i + safeConcurrency);
        const batchResults = await Promise.all(batch.map((token) => sendFcmNotificationDetailed(env, { ...notification, token })));
        results.push(...batchResults);
    }
    const sent = results.filter((r) => r.success).length;
    return { sent, failed: results.length - sent, results };
}

// === src/firebase/firestore.ts ===
function toFirestoreValue(val) {
    if (val === null || val === undefined) {
        return { nullValue: null };
    }
    if (typeof val === 'boolean') {
        return { booleanValue: val };
    }
    if (typeof val === 'number') {
        if (Number.isInteger(val)) {
            return { integerValue: val.toString() };
        }
        return { doubleValue: val };
    }
    if (typeof val === 'string') {
        // Check if ISO date string
        if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/.test(val)) {
            return { timestampValue: val };
        }
        return { stringValue: val };
    }
    if (val instanceof Date) {
        return { timestampValue: val.toISOString() };
    }
    if (Array.isArray(val)) {
        return { arrayValue: { values: val.map(toFirestoreValue) } };
    }
    if (typeof val === 'object') {
        const fields = {};
        for (const [k, v] of Object.entries(val)) {
            if (v !== undefined) {
                fields[k] = toFirestoreValue(v);
            }
        }
        return { mapValue: { fields } };
    }
    return { stringValue: String(val) };
}
function fromFirestoreValue(val) {
    if ('stringValue' in val)
        return val.stringValue;
    if ('integerValue' in val)
        return parseInt(val.integerValue, 10);
    if ('doubleValue' in val)
        return val.doubleValue;
    if ('booleanValue' in val)
        return val.booleanValue;
    if ('timestampValue' in val)
        return val.timestampValue;
    if ('nullValue' in val)
        return null;
    if ('mapValue' in val) {
        const res = {};
        const fields = val.mapValue.fields || {};
        for (const [k, v] of Object.entries(fields)) {
            res[k] = fromFirestoreValue(v);
        }
        return res;
    }
    if ('arrayValue' in val) {
        const values = val.arrayValue.values || [];
        return values.map(fromFirestoreValue);
    }
    return null;
}
function toFirestoreFields(obj) {
    const fields = {};
    for (const [k, v] of Object.entries(obj)) {
        if (v !== undefined) {
            fields[k] = toFirestoreValue(v);
        }
    }
    return fields;
}
function fromFirestoreDoc(doc) {
    const res = {};
    if (doc.name) {
        res._id = doc.name.split('/').pop();
        res._path = doc.name;
    }
    if (doc.updateTime) {
        res._updateTime = doc.updateTime;
    }
    const fields = doc.fields || {};
    for (const [k, v] of Object.entries(fields)) {
        res[k] = fromFirestoreValue(v);
    }
    return res;
}
class FirestoreClient {
    env;
    baseUrl;
    constructor(env) {
        this.env = env;
        const isProdEnv = String(env.ENVIRONMENT || '').toLowerCase() === 'production';
        const emuHost = isProdEnv ? '' : String(env.FIRESTORE_EMULATOR_HOST || '').trim();
        if (emuHost) {
            const cleanHost = emuHost.replace(/^https?:\/\//, '').replace(/\/+$/, '');
            this.baseUrl = `http://${cleanHost}/v1/projects/${env.FIREBASE_PROJECT_ID}/databases/(default)/documents`;
        }
        else {
            this.baseUrl = `https://firestore.googleapis.com/v1/projects/${env.FIREBASE_PROJECT_ID}/databases/(default)/documents`;
        }
    }
    async fetchAuth(url, init) {
        const isProdEnv = String(this.env.ENVIRONMENT || '').toLowerCase() === 'production';
        const isEmulator = !isProdEnv && Boolean(String(this.env.FIRESTORE_EMULATOR_HOST || '').trim());
        const token = isEmulator ? 'owner' : await getGoogleOAuthToken(this.env);
        const headers = new Headers(init?.headers);
        headers.set('Authorization', `Bearer ${token}`);
        headers.set('Content-Type', 'application/json');
        return fetch(url, {
            ...init,
            headers,
        });
    }
    async checkHealth() {
        const start = Date.now();
        try {
            if (this.env.SKIP_REVOCATION_CHECK === 'true' ||
                this.env.ENVIRONMENT === 'test' ||
                this.env.FIREBASE_PROJECT_ID === 'test-project-id' ||
                (typeof globalThis.process !== 'undefined' &&
                    globalThis.process?.env?.NODE_ENV === 'test')) {
                return { healthy: true, latencyMs: 0 };
            }
            const url = `${this.baseUrl}/institutes?pageSize=1`;
            const res = await this.fetchAuth(url);
            const latencyMs = Date.now() - start;
            if (res.ok) {
                return { healthy: true, latencyMs };
            }
            return { healthy: false, latencyMs, error: `Firestore status ${res.status}` };
        }
        catch (e) {
            const errMsg = e instanceof Error ? e.message : String(e);
            return { healthy: false, latencyMs: Date.now() - start, error: errMsg };
        }
    }
    async getDocument(path) {
        const url = `${this.baseUrl}/${path}`;
        const res = await this.fetchAuth(url);
        if (res.status === 404)
            return null;
        if (!res.ok) {
            const errText = await res.text();
            throw new AppError(`Firestore getDoc error (${res.status}): ${errText}`, res.status, 'FIRESTORE_ERROR');
        }
        const doc = (await res.json());
        return fromFirestoreDoc(doc);
    }
    async setDocument(path, data, merge = true) {
        const fields = toFirestoreFields(data);
        const queryParams = new URLSearchParams();
        if (merge) {
            for (const key of Object.keys(data)) {
                queryParams.append('updateMask.fieldPaths', key);
            }
        }
        const queryString = queryParams.toString() ? `?${queryParams.toString()}` : '';
        const url = `${this.baseUrl}/${path}${queryString}`;
        const res = await this.fetchAuth(url, {
            method: 'PATCH',
            body: JSON.stringify({ fields }),
        });
        if (!res.ok) {
            const errText = await res.text();
            throw new AppError(`Firestore setDoc error (${res.status}): ${errText}`, res.status, 'FIRESTORE_ERROR');
        }
        const result = (await res.json());
        return fromFirestoreDoc(result);
    }
    async createDocument(parentPath, collectionId, data, documentId) {
        const fields = toFirestoreFields(data);
        const queryParams = new URLSearchParams();
        if (documentId) {
            queryParams.set('documentId', documentId);
        }
        const queryString = queryParams.toString() ? `?${queryParams.toString()}` : '';
        const parentUrl = parentPath ? `${this.baseUrl}/${parentPath}/${collectionId}${queryString}` : `${this.baseUrl}/${collectionId}${queryString}`;
        const res = await this.fetchAuth(parentUrl, {
            method: 'POST',
            body: JSON.stringify({ fields }),
        });
        if (!res.ok) {
            const errText = await res.text();
            throw new AppError(`Firestore createDoc error (${res.status}): ${errText}`, res.status, 'FIRESTORE_ERROR');
        }
        const result = (await res.json());
        return fromFirestoreDoc(result);
    }
    async runQuery(collectionId, filters, limit = 100) {
        const url = `${this.baseUrl}:runQuery`;
        const structuredQuery = {
            from: [{ collectionId }],
            limit,
        };
        if (filters && filters.length > 0) {
            const validFilters = filters.filter((f) => {
                const supportedOps = ['EQUAL', 'GREATER_THAN', 'LESS_THAN_OR_EQUAL', 'IN', 'NOT_IN', 'ARRAY_CONTAINS', 'ARRAY_CONTAINS_ANY'];
                return supportedOps.includes(f.op);
            });
            if (validFilters.length === 1) {
                const f = validFilters[0];
                if (f.op === 'IN' || f.op === 'NOT_IN' || f.op === 'ARRAY_CONTAINS' || f.op === 'ARRAY_CONTAINS_ANY') {
                    // For IN/NOT_IN/ARRAY_CONTAINS/ARRAY_CONTAINS_ANY, value must be an array
                    const arrValue = Array.isArray(f.value) ? f.value : [f.value];
                    structuredQuery.where = {
                        fieldFilter: {
                            field: { fieldPath: f.field },
                            op: f.op,
                            value: toFirestoreValue(arrValue),
                        },
                    };
                }
                else {
                    structuredQuery.where = {
                        fieldFilter: {
                            field: { fieldPath: f.field },
                            op: f.op,
                            value: toFirestoreValue(f.value),
                        },
                    };
                }
            }
            else {
                const mappedFilters = validFilters.map((f) => {
                    if (f.op === 'IN' || f.op === 'NOT_IN' || f.op === 'ARRAY_CONTAINS' || f.op === 'ARRAY_CONTAINS_ANY') {
                        const arrValue = Array.isArray(f.value) ? f.value : [f.value];
                        return {
                            fieldFilter: {
                                field: { fieldPath: f.field },
                                op: f.op,
                                value: toFirestoreValue(arrValue),
                            },
                        };
                    }
                    return {
                        fieldFilter: {
                            field: { fieldPath: f.field },
                            op: f.op,
                            value: toFirestoreValue(f.value),
                        },
                    };
                });
                structuredQuery.where = {
                    compositeFilter: {
                        op: 'AND',
                        filters: mappedFilters,
                    },
                };
            }
        }
        const res = await this.fetchAuth(url, {
            method: 'POST',
            body: JSON.stringify({ structuredQuery }),
        });
        if (!res.ok) {
            const errText = await res.text();
            throw new AppError(`Firestore runQuery error (${res.status}): ${errText}`, res.status, 'FIRESTORE_ERROR');
        }
        const items = (await res.json());
        const results = [];
        for (const item of items) {
            if (item.document) {
                results.push(fromFirestoreDoc(item.document));
            }
        }
        return results;
    }
    async listDocuments(collectionId, pageSize = 300, pageToken) {
        const queryParams = new URLSearchParams();
        queryParams.set('pageSize', String(Math.max(1, Math.min(pageSize, 1000))));
        if (pageToken) {
            queryParams.set('pageToken', pageToken);
        }
        const url = `${this.baseUrl}/${collectionId}?${queryParams.toString()}`;
        const res = await this.fetchAuth(url);
        if (res.status === 404) {
            return { documents: [] };
        }
        if (!res.ok) {
            const errText = await res.text();
            throw new AppError(`Firestore listDocuments error (${res.status}): ${errText}`, res.status, 'FIRESTORE_ERROR');
        }
        const body = (await res.json());
        return {
            documents: (body.documents || []).map(fromFirestoreDoc),
            nextPageToken: body.nextPageToken,
        };
    }
    /**
     * Safe OR filter support: executes multiple queries and merges results (Firestore doesn't support OR natively across fields).
     * Use for simple cases where you need fieldA IN [...] OR fieldB IN [...].
     * Results are deduplicated by document ID.
     */
    async runOrQuery(collectionId, orFilters, limit = 100) {
        const allResults = new Map();
        for (const filter of orFilters) {
            const results = await this.runQuery(collectionId, [filter], limit);
            for (const doc of results) {
                const id = (doc._id || doc.id);
                if (id && !allResults.has(id)) {
                    allResults.set(id, doc);
                }
            }
        }
        return Array.from(allResults.values()).slice(0, limit);
    }
    async commitBatchWrites(writes) {
        const url = `${this.baseUrl}:commit`;
        const formattedWrites = writes.map((w) => {
            if (w.update) {
                const fullDocName = w.update.name.startsWith('projects/')
                    ? w.update.name
                    : `projects/${this.env.FIREBASE_PROJECT_ID}/databases/(default)/documents/${w.update.name}`;
                const fields = toFirestoreFields(w.update.fields);
                const updateObj = {
                    update: {
                        name: fullDocName,
                        fields,
                    },
                };
                if (w.update.updateMask) {
                    updateObj.updateMask = { fieldPaths: w.update.updateMask };
                }
                if (w.currentDocument) {
                    updateObj.currentDocument = w.currentDocument;
                }
                return updateObj;
            }
            if (w.delete) {
                const fullDocName = w.delete.startsWith('projects/')
                    ? w.delete
                    : `projects/${this.env.FIREBASE_PROJECT_ID}/databases/(default)/documents/${w.delete}`;
                const deleteObj = { delete: fullDocName };
                if (w.currentDocument) {
                    deleteObj.currentDocument = w.currentDocument;
                }
                return deleteObj;
            }
            return {};
        });
        const res = await this.fetchAuth(url, {
            method: 'POST',
            body: JSON.stringify({ writes: formattedWrites }),
        });
        if (!res.ok) {
            const errText = await res.text();
            throw new AppError(`Firestore commit error (${res.status}): ${errText}`, res.status, 'FIRESTORE_ERROR');
        }
    }
}

// === src/auth/firebase-token.ts ===
// Cache for revoked/disabled user checks (5 min TTL)
const revocationCache = new Map();
const REVOCATION_CACHE_TTL = 5 * 60 * 1000;
let cachedJwks = null;
const cryptoKeyCache = new Map();
function base64UrlDecode(str) {
    let base64 = str.replace(/-/g, '+').replace(/_/g, '/');
    while (base64.length % 4) {
        base64 += '=';
    }
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
        bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
}
function parseJwtSection(section) {
    const bytes = base64UrlDecode(section);
    const text = new TextDecoder().decode(bytes);
    return JSON.parse(text);
}
async function getGoogleJwks() {
    const now = Date.now();
    if (cachedJwks && cachedJwks.expiresAt > now) {
        return cachedJwks.keys;
    }
    const res = await fetch('https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com');
    if (!res.ok) {
        throw new UnauthorizedError('Failed to fetch Google public verification keys');
    }
    const cacheControl = res.headers.get('cache-control');
    let maxAge = 3600;
    if (cacheControl) {
        const match = cacheControl.match(/max-age=(\d+)/);
        if (match)
            maxAge = parseInt(match[1], 10);
    }
    const data = (await res.json());
    cachedJwks = {
        keys: data.keys,
        expiresAt: now + maxAge * 1000,
    };
    cryptoKeyCache.clear();
    return data.keys;
}
async function getCryptoKey(jwk) {
    const cached = cryptoKeyCache.get(jwk.kid);
    if (cached)
        return cached;
    const key = await crypto.subtle.importKey('jwk', {
        kty: jwk.kty,
        alg: jwk.alg,
        use: jwk.use,
        n: jwk.n,
        e: jwk.e,
    }, {
        name: 'RSASSA-PKCS1-v1_5',
        hash: 'SHA-256',
    }, false, ['verify']);
    cryptoKeyCache.set(jwk.kid, key);
    return key;
}
/**
 * Checks if a Firebase user account is disabled or token revoked.
 * Uses Firebase Auth REST API with service account.
 * Cached for 5 minutes to avoid excessive API calls.
 * STRICTLY FAILS CLOSED on API/network error to guarantee security.
 */
async function checkUserRevocation(env, uid, authTime) {
    // Explicitly allow skipping revocation checks ONLY when BOTH conditions are met:
    // 1. SKIP_REVOCATION_CHECK === 'true' (explicit string, not boolean true)
    // 2. FIREBASE_PROJECT_ID === 'test-project-id' (explicit test project)
    const isTestBypass = env.SKIP_REVOCATION_CHECK === 'true' &&
        env.FIREBASE_PROJECT_ID === 'test-project-id';
    if (isTestBypass) {
        return;
    }
    // Fail closed if service account is unconfigured
    if (!env.FIREBASE_CLIENT_EMAIL || !env.FIREBASE_PRIVATE_KEY) {
        const isTestEnv = env.ENVIRONMENT === 'test' ||
            env.SKIP_REVOCATION_CHECK === true ||
            env.SKIP_REVOCATION_CHECK === 'true';
        if (isTestEnv) {
            return;
        }
        throw new UnauthorizedError('Authentication verification service misconfigured in production: missing service account credentials');
    }
    const now = Date.now();
    const cacheKey = `${env.FIREBASE_PROJECT_ID || 'default'}:${uid}`;
    const cached = revocationCache.get(cacheKey);
    if (cached && cached.expiresAt > now) {
        if (cached.disabled) {
            throw new UnauthorizedError('Account has been disabled. Please contact support.');
        }
        if (cached.validSince && authTime && authTime < cached.validSince) {
            throw new UnauthorizedError('User session has been revoked. Please sign in again.');
        }
        return;
    }
    try {
        const isProdEnv = String(env.ENVIRONMENT || '').toLowerCase() === 'production';
        const authEmu = isProdEnv ? '' : String(env.FIREBASE_AUTH_EMULATOR_HOST || '').trim();
        const accessToken = authEmu ? 'owner' : await getGoogleOAuthToken(env);
        const projectId = env.FIREBASE_PROJECT_ID;
        const authBase = authEmu
            ? `http://${authEmu.replace(/^https?:\/\//, '').replace(/\/+$/, '')}/identitytoolkit.googleapis.com`
            : 'https://identitytoolkit.googleapis.com';
        const lookupUrl = `${authBase}/v1/projects/${encodeURIComponent(projectId)}/accounts:lookup`;
        // Query project-scoped Identity Toolkit REST API using OAuth2 service account token
        const res = await fetch(lookupUrl, {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${accessToken}`,
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({ localId: [uid] }),
        });
        if (!res.ok) {
            const errText = await res.text().catch(() => '');
            console.error(`Revocation check failed for ${uid}: HTTP ${res.status} ${errText}`);
            throw new UnauthorizedError('Authentication verification service unavailable. Please retry.');
        }
        const data = await res.json();
        const user = data.users?.[0];
        if (!user) {
            throw new UnauthorizedError('User does not exist or has been deleted');
        }
        const disabled = user.disabled === true;
        const validSinceSec = user.validSince ? parseInt(user.validSince, 10) : undefined;
        revocationCache.set(cacheKey, {
            disabled,
            validSince: validSinceSec,
            expiresAt: now + REVOCATION_CACHE_TTL,
        });
        if (disabled) {
            throw new UnauthorizedError('Account has been disabled. Please contact support.');
        }
        if (validSinceSec && authTime && authTime < validSinceSec) {
            throw new UnauthorizedError('User session has been revoked. Please sign in again.');
        }
    }
    catch (e) {
        if (e instanceof UnauthorizedError) {
            throw e;
        }
        console.error(`Revocation check error for ${uid}:`, e);
        throw new UnauthorizedError('Authentication verification temporarily unavailable. Please retry.');
    }
}
async function verifyFirebaseIdToken(token, expectedProjectId, env // Optional env for revocation check
) {
    if (!token || typeof token !== 'string') {
        throw new UnauthorizedError('Missing or empty authorization token');
    }
    const parts = token.split('.');
    if (parts.length !== 3) {
        throw new UnauthorizedError('Malformed JWT structure');
    }
    const [headerB64, payloadB64, signatureB64] = parts;
    let header;
    let payload;
    try {
        header = parseJwtSection(headerB64);
        payload = parseJwtSection(payloadB64);
    }
    catch {
        throw new UnauthorizedError('Failed to parse JWT header or payload');
    }
    const isProdEnv = String(env?.ENVIRONMENT || '').toLowerCase() === 'production';
    const isEmulatorMode = !isProdEnv && Boolean(String(env?.FIREBASE_AUTH_EMULATOR_HOST || '').trim());
    const isEmulatorToken = isEmulatorMode && header.alg === 'none';
    if (!isEmulatorToken && (header.alg !== 'RS256' || !header.kid)) {
        throw new UnauthorizedError('Invalid JWT header algorithm or missing key ID');
    }
    // Audience & Issuer validation
    const expectedIssuer = `https://securetoken.google.com/${expectedProjectId}`;
    if (payload.iss !== expectedIssuer) {
        throw new UnauthorizedError(`Invalid token issuer: expected ${expectedIssuer}`);
    }
    if (payload.aud !== expectedProjectId) {
        throw new UnauthorizedError(`Invalid token audience: expected ${expectedProjectId}`);
    }
    if (!payload.sub || typeof payload.sub !== 'string') {
        throw new UnauthorizedError('Invalid token subject (missing UID)');
    }
    const nowSec = Math.floor(Date.now() / 1000);
    const exp = Number(payload.exp);
    const iat = Number(payload.iat);
    if (isNaN(exp) || exp < nowSec) {
        throw new UnauthorizedError('Firebase ID token has expired');
    }
    // 5 minutes clock skew tolerance
    if (isNaN(iat) || iat > nowSec + 300) {
        throw new UnauthorizedError('Token issued in the future');
    }
    if (!isEmulatorToken) {
        // Fetch matching Google JWK key
        const jwks = await getGoogleJwks();
        const matchingJwk = jwks.find((k) => k.kid === header.kid);
        if (!matchingJwk) {
            throw new UnauthorizedError('No matching public key found for token key ID');
        }
        const cryptoKey = await getCryptoKey(matchingJwk);
        const dataToVerify = new TextEncoder().encode(`${headerB64}.${payloadB64}`);
        const signatureBytes = base64UrlDecode(signatureB64);
        const isValid = await crypto.subtle.verify({ name: 'RSASSA-PKCS1-v1_5' }, cryptoKey, signatureBytes, dataToVerify);
        if (!isValid) {
            throw new UnauthorizedError('Cryptographic signature verification failed');
        }
    }
    // Check token revocation / account disabled (if env provided)
    if (env) {
        const uid = payload.sub;
        const authTime = Number(payload.auth_time || iat);
        await checkUserRevocation(env, uid, authTime);
    }
    return {
        ...payload,
        uid: payload.sub,
        email: payload.email,
        name: payload.name,
        iss: payload.iss,
        aud: payload.aud,
        sub: payload.sub,
        iat,
        exp,
        auth_time: Number(payload.auth_time || iat),
    };
}

// === src/auth/admin-auth.ts ===
async function verifyAdminUser(uid, env, firestore) {
    if (!uid) {
        throw new ForbiddenError('Unauthorized: Missing user UID');
    }
    // 1. Check designated Admin ID from environment secret
    const configuredAdminIds = [
        env.ADMIN_ID,
        env.ADMIN_UID,
        env.ADMIN_BOOTSTRAP_UID,
    ].filter(Boolean).map((id) => id.trim());
    if (configuredAdminIds.includes(uid.trim())) {
        return true;
    }
    // 2. Query admin_users/{uid} in Firestore
    const adminDoc = await firestore.getDocument(`admin_users/${uid}`);
    const allowedRoles = ['super_admin', 'admin', 'support', 'read_only'];
    if (adminDoc &&
        adminDoc.active === true &&
        typeof adminDoc.role === 'string' &&
        allowedRoles.includes(adminDoc.role.trim().toLowerCase())) {
        return true;
    }
    throw new ForbiddenError('Administrator permissions required for this operation');
}

// === src/services/email-service.ts ===
const EMAIL_ADDRESS_REGEX = /^[^\s@<>()[\]\\,;:\s@"]+@[^\s@<>()[\]\\,;:\s@"]+\.[^\s@<>()[\]\\,;:\s@"]+$/;
function escapeHtml(input) {
    return input
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}
/**
 * Prevents SMTP header / CRLF injection by stripping CR/LF and control characters.
 */
function sanitizeHeaderValue(input) {
    return input.replace(/[\r\n\0]+/g, ' ').trim();
}
/**
 * Escapes leading dots on lines per RFC 5321 Section 4.5.2 (transparency).
 */
function dotStuffSmtpBody(body) {
    return body.replace(/\r?\n/g, '\r\n').replace(/(^|\r\n)\./g, '$1..');
}
function toBase64Utf8(value) {
    const bytes = new TextEncoder().encode(value);
    let binary = '';
    for (let i = 0; i < bytes.length; i++) {
        binary += String.fromCharCode(bytes[i]);
    }
    return btoa(binary);
}
function buildOtpEmailTemplate(params) {
    const safeOtp = escapeHtml(params.otp);
    const purposeLabel = params.purpose === 'password_reset'
        ? 'Password Reset'
        : params.purpose === 'login_verification'
            ? 'Login Verification'
            : 'Email Verification';
    const subject = `RyuBreed Academia — ${purposeLabel} Code (${params.otp})`;
    const text = [
        `RyuBreed Academia — ${purposeLabel}`,
        '',
        `Your one-time verification code is: ${params.otp}`,
        `This code expires in ${params.expiryMinutes} minutes.`,
        '',
        'If you did not request this code, please ignore this email.',
    ].join('\n');
    const html = `
<div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 520px; margin: 0 auto; padding: 24px; color: #111827;">
  <h2 style="margin: 0 0 12px; font-size: 20px; color: #0f172a;">RyuBreed Academia</h2>
  <p style="margin: 0 0 16px; font-size: 14px; color: #334155;">Use the verification code below to complete your <strong>${escapeHtml(purposeLabel)}</strong>:</p>
  <div style="background: #f1f5f9; border: 1px solid #cbd5e1; border-radius: 8px; padding: 16px; text-align: center; margin: 16px 0;">
    <span style="font-size: 32px; font-weight: 700; letter-spacing: 8px; color: #0f172a;">${safeOtp}</span>
  </div>
  <p style="margin: 0 0 8px; font-size: 13px; color: #475569;">This code is valid for <strong>${params.expiryMinutes} minutes</strong> and can only be used once.</p>
  <p style="margin: 16px 0 0; font-size: 12px; color: #64748b;">If you did not request this code, you can safely ignore this email.</p>
</div>`.trim();
    return { subject, html, text };
}
function buildLoginNotificationTemplate(params) {
    const safeEmail = escapeHtml(params.email);
    const safeTime = escapeHtml(params.timestampIso);
    const safeMethod = escapeHtml(params.method || 'Email & Password');
    const safeDevice = params.deviceInfo ? escapeHtml(params.deviceInfo) : null;
    const safeIp = params.ipAddress ? escapeHtml(params.ipAddress) : null;
    const subject = 'RyuBreed Academia — New Sign-In Detected';
    const textLines = [
        'RyuBreed Academia — Security Alert',
        '',
        `A sign-in to your account (${params.email}) was recorded.`,
        `Time (UTC): ${params.timestampIso}`,
        `Method: ${params.method || 'Email & Password'}`,
    ];
    if (params.deviceInfo)
        textLines.push(`Device: ${params.deviceInfo}`);
    if (params.ipAddress)
        textLines.push(`IP Address: ${params.ipAddress}`);
    textLines.push('', 'If this was not you, please reset your password immediately.');
    const html = `
<div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 520px; margin: 0 auto; padding: 24px; color: #111827;">
  <h2 style="margin: 0 0 12px; font-size: 20px; color: #0f172a;">New Sign-In to RyuBreed Academia</h2>
  <p style="margin: 0 0 16px; font-size: 14px; color: #334155;">We detected a new sign-in to <strong>${safeEmail}</strong>:</p>
  <table style="width: 100%; border-collapse: collapse; font-size: 13px; margin-bottom: 16px;">
    <tr><td style="padding: 6px 0; color: #64748b;">Time (UTC)</td><td style="padding: 6px 0; color: #0f172a; font-weight: 500;">${safeTime}</td></tr>
    <tr><td style="padding: 6px 0; color: #64748b;">Method</td><td style="padding: 6px 0; color: #0f172a; font-weight: 500;">${safeMethod}</td></tr>
    ${safeDevice ? `<tr><td style="padding: 6px 0; color: #64748b;">Device</td><td style="padding: 6px 0; color: #0f172a; font-weight: 500;">${safeDevice}</td></tr>` : ''}
    ${safeIp ? `<tr><td style="padding: 6px 0; color: #64748b;">IP Address</td><td style="padding: 6px 0; color: #0f172a; font-weight: 500;">${safeIp}</td></tr>` : ''}
  </table>
  <p style="margin: 0; font-size: 12px; color: #dc2626;">If you did not sign in, please reset your password immediately.</p>
</div>`.trim();
    return { subject, html, text: textLines.join('\n') };
}
class SmtpLineReader {
    reader;
    decoder = new TextDecoder();
    buffer = '';
    constructor(readable) {
        this.reader = readable.getReader();
    }
    async readResponse(timeoutMs = 15000) {
        const lines = [];
        const deadline = Date.now() + timeoutMs;
        while (true) {
            const nlIndex = this.buffer.indexOf('\n');
            if (nlIndex !== -1) {
                const rawLine = this.buffer.slice(0, nlIndex).replace(/\r$/, '');
                this.buffer = this.buffer.slice(nlIndex + 1);
                lines.push(rawLine);
                // Multi-line SMTP reply has '-' at index 3; final line has ' ' or end-of-line
                if (/^\d{3}(?: |$)/.test(rawLine)) {
                    return {
                        code: parseInt(rawLine.slice(0, 3), 10),
                        lines,
                    };
                }
                continue;
            }
            const remaining = deadline - Date.now();
            if (remaining <= 0) {
                throw new Error('SMTP server response timeout');
            }
            const readPromise = this.reader.read();
            const timeoutPromise = new Promise((_, reject) => setTimeout(() => reject(new Error('SMTP server response timeout')), remaining));
            const { value, done } = await Promise.race([readPromise, timeoutPromise]);
            if (done) {
                throw new Error('SMTP connection closed unexpectedly');
            }
            if (value) {
                this.buffer += this.decoder.decode(value, { stream: true });
            }
        }
    }
    release() {
        try {
            this.reader.releaseLock();
        }
        catch {
            // ignore if already released
        }
    }
}
class EmailService {
    env;
    socketConnector;
    constructor(env, socketConnector) {
        this.env = env;
        this.socketConnector = socketConnector;
    }
    async openSocket(hostname, port, secureTransport) {
        if (this.socketConnector) {
            return this.socketConnector({ hostname, port }, { secureTransport, allowHalfOpen: false });
        }
        // Dynamic import avoids breaking Node.js test runner while using native Worker sockets in production.
        const mod = (await import('cloudflare:sockets'));
        return mod.connect({ hostname, port }, { secureTransport, allowHalfOpen: false });
    }
    extractEmailAddress(header) {
        const clean = sanitizeHeaderValue(header);
        const match = clean.match(/<([^>]+)>/);
        return (match ? match[1] : clean).trim();
    }
    async sendEmail(payload) {
        const host = (this.env.SMTP_HOST || 'smtp.gmail.com').trim();
        const port = Number(this.env.SMTP_PORT || 587);
        const user = (this.env.SMTP_USER || '').trim();
        const pass = (this.env.SMTP_PASS || '').trim();
        const useTlsFlag = String(this.env.SMTP_USE_TLS ?? 'true').toLowerCase() !== 'false';
        if (!user || !pass) {
            if ((this.env.ENVIRONMENT || '').toLowerCase() === 'production') {
                return {
                    sent: false,
                    provider: 'smtp',
                    error: 'SMTP service is not configured (missing SMTP_USER or SMTP_PASS)',
                };
            }
            console.warn(`[EmailService] SMTP credentials not configured; skipping email to ${payload.to}`);
            return {
                sent: true,
                skipped: true,
                provider: 'smtp-noop',
            };
        }
        const recipient = this.extractEmailAddress(payload.to);
        if (!EMAIL_ADDRESS_REGEX.test(recipient)) {
            return {
                sent: false,
                provider: 'smtp',
                error: 'Invalid recipient email address',
            };
        }
        const fromHeader = sanitizeHeaderValue(this.env.SMTP_FROM || `RyuBreed Academia <${user}>`);
        const senderEnvelope = this.extractEmailAddress(fromHeader);
        if (!EMAIL_ADDRESS_REGEX.test(senderEnvelope)) {
            return {
                sent: false,
                provider: 'smtp',
                error: 'Invalid SMTP_FROM sender address',
            };
        }
        const safeSubject = sanitizeHeaderValue(payload.subject);
        const implicitTls = port === 465;
        const initialTransport = implicitTls
            ? 'on'
            : useTlsFlag
                ? 'starttls'
                : 'off';
        let socket = null;
        let reader = null;
        let writer = null;
        const encoder = new TextEncoder();
        const writeCmd = async (line) => {
            if (!writer)
                throw new Error('SMTP writer unavailable');
            await writer.write(encoder.encode(`${line}\r\n`));
        };
        const expectCode = async (expected, step) => {
            if (!reader)
                throw new Error('SMTP reader unavailable');
            const res = await reader.readResponse();
            if (!expected.includes(res.code)) {
                throw new Error(`SMTP ${step} failed (${res.code}): ${res.lines.join(' ')}`);
            }
            return res;
        };
        try {
            socket = await this.openSocket(host, port, initialTransport);
            reader = new SmtpLineReader(socket.readable);
            writer = socket.writable.getWriter();
            // 1. Server greeting
            await expectCode([220], 'greeting');
            // 2. EHLO
            await writeCmd('EHLO ryubreed-worker.local');
            await expectCode([250], 'EHLO');
            // 3. Upgrade via STARTTLS before sending credentials when not on implicit TLS (465)
            if (!implicitTls && useTlsFlag) {
                if (typeof socket.startTls !== 'function') {
                    throw new Error('SMTP STARTTLS not supported by socket');
                }
                await writeCmd('STARTTLS');
                await expectCode([220], 'STARTTLS');
                reader.release();
                writer.releaseLock();
                socket = socket.startTls();
                reader = new SmtpLineReader(socket.readable);
                writer = socket.writable.getWriter();
                await writeCmd('EHLO ryubreed-worker.local');
                await expectCode([250], 'EHLO after STARTTLS');
            }
            // 4. Authenticate via AUTH LOGIN (compatible with Gmail, Outlook, Zoho, custom SMTP)
            await writeCmd('AUTH LOGIN');
            await expectCode([334], 'AUTH LOGIN');
            await writeCmd(toBase64Utf8(user));
            await expectCode([334], 'AUTH username');
            await writeCmd(toBase64Utf8(pass));
            await expectCode([235], 'AUTH password');
            // 5. Envelope
            await writeCmd(`MAIL FROM:<${senderEnvelope}>`);
            await expectCode([250], 'MAIL FROM');
            await writeCmd(`RCPT TO:<${recipient}>`);
            await expectCode([250, 251], 'RCPT TO');
            // 6. Message DATA (RFC 5322 multipart/alternative with RFC 5321 dot-stuffing)
            await writeCmd('DATA');
            await expectCode([354], 'DATA');
            const boundary = `ryubreed_${crypto.randomUUID().replace(/-/g, '')}`;
            const senderDomain = senderEnvelope.split('@')[1] || 'gmail.com';
            const messageId = `<${crypto.randomUUID()}@${senderDomain}>`;
            const mimeMessage = [
                `From: ${fromHeader}`,
                `To: <${recipient}>`,
                `Subject: ${safeSubject}`,
                `Date: ${new Date().toUTCString()}`,
                `Message-ID: ${messageId}`,
                'MIME-Version: 1.0',
                `Content-Type: multipart/alternative; boundary="${boundary}"`,
                '',
                `--${boundary}`,
                'Content-Type: text/plain; charset=UTF-8',
                'Content-Transfer-Encoding: 8bit',
                '',
                payload.text,
                '',
                `--${boundary}`,
                'Content-Type: text/html; charset=UTF-8',
                'Content-Transfer-Encoding: 8bit',
                '',
                payload.html,
                '',
                `--${boundary}--`,
            ].join('\r\n');
            const stuffed = dotStuffSmtpBody(mimeMessage);
            await writer.write(encoder.encode(`${stuffed}\r\n.\r\n`));
            await expectCode([250], 'DATA end');
            await writeCmd('QUIT').catch(() => { });
            return {
                sent: true,
                provider: 'smtp',
                messageId,
            };
        }
        catch (err) {
            return {
                sent: false,
                provider: 'smtp',
                error: err instanceof Error ? err.message : 'SMTP delivery error',
            };
        }
        finally {
            reader?.release();
            try {
                writer?.releaseLock();
            }
            catch {
                // ignore
            }
            try {
                await socket?.close();
            }
            catch {
                // ignore
            }
        }
    }
}

// === src/auth/otp-service.ts ===
const OTP_EXPIRY_MS = 5 * 60 * 1000; // 5 minutes
const OTP_RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000; // 15 minutes
const OTP_MAX_ATTEMPTS = 5;
const VALID_PURPOSES = new Set([
    'email_verification',
    'password_reset',
    'login_verification',
]);
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
function normalizeEmail(email) {
    return email.trim().toLowerCase();
}
function validateOtpPurpose(purpose) {
    const normalized = (purpose || 'email_verification').trim();
    if (!VALID_PURPOSES.has(normalized)) {
        throw new AppError('Invalid OTP purpose. Allowed: email_verification, password_reset, login_verification', 400, 'INVALID_OTP_PURPOSE');
    }
    return normalized;
}
/**
 * Generates a cryptographically secure 6-digit numeric OTP without modulo bias.
 */
function generateNumericOtp(digits = 6) {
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
async function hashOtp(email, purpose, otp, secret) {
    const encoder = new TextEncoder();
    const key = await crypto.subtle.importKey('raw', encoder.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
    const message = `${normalizeEmail(email)}:${purpose}:${otp.trim()}`;
    const sigBuffer = await crypto.subtle.sign('HMAC', key, encoder.encode(message));
    return Array.from(new Uint8Array(sigBuffer))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
}
class OtpService {
    env;
    firestore;
    emailService;
    constructor(env, firestore, emailService) {
        this.env = env;
        this.firestore = firestore;
        this.emailService = emailService || new EmailService(env);
    }
    getHmacSecret() {
        const secret = this.env.OTP_HMAC_SECRET?.trim();
        if (secret && secret.length > 0) {
            return secret;
        }
        // Fallback chain ONLY allowed in test/development environments
        const isTestOrDevEnv = !this.env ||
            this.env.ENVIRONMENT === 'test' ||
            this.env.ENVIRONMENT === 'development' ||
            this.env.FIREBASE_PROJECT_ID === 'test-project-id';
        if (isTestOrDevEnv) {
            return (this.env.LICENSE_SIGNING_SECRET?.trim() ||
                'ryubreed-otp-hmac-fallback-secret');
        }
        // Production: require OTP_HMAC_SECRET with sufficient entropy
        const prodSecret = this.env.OTP_HMAC_SECRET?.trim();
        if (!prodSecret || prodSecret.length < 32) {
            throw new Error('SECURITY_CONFIG_ERROR: OTP_HMAC_SECRET (min 32 chars) is required in production. Set OTP_HMAC_SECRET in environment secrets.');
        }
        return prodSecret;
    }
    async sendOtp(params) {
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
            throw new AppError(emailResult.error || 'Failed to deliver verification email', 502, 'EMAIL_DELIVERY_FAILED');
        }
        const nowMs = Date.now();
        const nowIso = new Date(nowMs).toISOString();
        const expiresAtMs = nowMs + OTP_EXPIRY_MS;
        const expiresAt = new Date(expiresAtMs).toISOString();
        // 2. Invalidate prior unused OTPs for the same email + purpose.
        // Single-field query avoids requiring a Firestore composite index.
        const existing = await this.firestore.runQuery('email_otps', [{ field: 'email', op: 'EQUAL', value: email }], 50);
        const priorSamePurpose = existing.filter((doc) => doc.isUsed === false &&
            String(doc.purpose || '') === purpose &&
            typeof doc.id === 'string');
        if (priorSamePurpose.length > 0) {
            await Promise.all(priorSamePurpose.map((doc) => this.firestore.setDocument(`email_otps/${String(doc.id)}`, {
                isUsed: true,
                invalidatedAt: nowIso,
            }, true)));
        }
        // 3. Persist the new hashed OTP with strict 5-minute expiry.
        const docId = `otp_${crypto.randomUUID()}`;
        const newOtpDoc = {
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
    async verifyOtp(params) {
        if (!params.email || !EMAIL_REGEX.test(params.email.trim())) {
            throw new AppError('A valid email address is required', 400, 'INVALID_EMAIL');
        }
        const email = normalizeEmail(params.email);
        const purpose = validateOtpPurpose(params.purpose);
        const otp = (params.otp || '').trim();
        if (!/^\d{6}$/.test(otp)) {
            throw new AppError('OTP must be a 6-digit numeric code', 400, 'INVALID_OTP_FORMAT');
        }
        const records = await this.firestore.runQuery('email_otps', [{ field: 'email', op: 'EQUAL', value: email }], 50);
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
        const expiresAtMs = typeof latest.expiresAtMs === 'number'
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
            throw new AppError('Maximum OTP attempts exceeded. Please request a new code.', 429, 'OTP_MAX_ATTEMPTS');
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
                throw new AppError('Maximum OTP attempts exceeded. Please request a new code.', 429, 'OTP_MAX_ATTEMPTS');
            }
            throw new AppError(`Invalid OTP code. ${maxAttempts - nextAttempts} attempt(s) remaining.`, 400, 'INVALID_OTP');
        }
        if (docId) {
            await this.firestore.setDocument(`email_otps/${docId}`, {
                isUsed: true,
                verifiedAt: nowIso,
            });
        }
        const targetUid = typeof latest.userId === 'string' && latest.userId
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
    async markFirebaseEmailVerified(uid, env) {
        // Best-effort: if service account credentials are missing, skip silently.
        if (!env.FIREBASE_CLIENT_EMAIL || !env.FIREBASE_PRIVATE_KEY) {
            console.warn(`[OtpService] markFirebaseEmailVerified skipped: missing FIREBASE_CLIENT_EMAIL or FIREBASE_PRIVATE_KEY env vars`);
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
                console.warn(`[OtpService] markFirebaseEmailVerified failed for uid=${uid}: HTTP ${res.status} ${errorBody}`);
                // Non-fatal: we don't want OTP verification to fail just because
                // the Firebase update couldn't complete. The OTP itself was verified
                // successfully on our side.
            }
            else {
                console.info(`[OtpService] markFirebaseEmailVerified succeeded for uid=${uid}`);
            }
        }
        catch (err) {
            const message = err instanceof Error ? err.message : 'Unknown error';
            console.warn(`[OtpService] markFirebaseEmailVerified exception for uid=${uid}: ${message}`);
        }
    }
    /**
     * Best-effort login notification email. Never throws so email delivery issues
     * do not block user authentication.
     */
    async sendLoginNotification(params) {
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
        }
        catch (err) {
            const message = err instanceof Error ? err.message : 'Unknown email error';
            console.warn(`[OtpService] Login notification exception for ${email}: ${message}`);
            return { notified: false, error: message };
        }
    }
}

// === src/subscription/plans.ts ===
const CURRENCY_SYMBOLS = {
    INR: '₹',
    USD: '$',
    EUR: '€',
    GBP: '£',
    AED: 'AED ',
    SGD: 'S$',
};
function resolveCurrencySymbol(currency, explicitSymbol) {
    if (explicitSymbol && explicitSymbol.trim().length > 0) {
        return explicitSymbol.trim();
    }
    const code = (currency || 'INR').trim().toUpperCase();
    return CURRENCY_SYMBOLS[code] || `${code} `;
}
function normalizeAccessMode(raw, fallback = 'full') {
    if (typeof raw !== 'string')
        return fallback;
    const v = raw.trim().toLowerCase();
    if (v === 'full' || v === 'read_only' || v === 'readonly' || v === 'locked') {
        return v === 'readonly' ? 'read_only' : v;
    }
    return fallback;
}
function normalizeQuotaNum(raw, fallback) {
    if (raw === null || raw === undefined)
        return fallback;
    const n = Number(raw);
    if (!Number.isFinite(n))
        return fallback;
    if (n < 0 || n >= 999999)
        return -1; // -1 represents Unlimited
    return Math.floor(n);
}
function buildDefaultPermissions(existingSeed) {
    if (existingSeed) {
        return {
            quotas: { ...existingSeed.quotas },
            screenPermissions: { ...existingSeed.screenPermissions },
            featurePermissions: { ...existingSeed.featurePermissions },
        };
    }
    const screenPermissions = {};
    for (const s of SCREEN_KEYS)
        screenPermissions[s] = 'full';
    const featurePermissions = {};
    for (const f of FEATURE_KEYS)
        featurePermissions[f] = 'full';
    return {
        quotas: {
            maxStudents: -1,
            maxBatches: -1,
            maxStaff: -1,
            dailyBackupRestoreLimit: DEFAULT_DAILY_BACKUP_RESTORE_LIMIT,
        },
        screenPermissions,
        featurePermissions,
    };
}
/**
 * Normalizes any raw plan record (full dynamic record or legacy compact record)
 * into the canonical DynamicPlanDef schema without introducing hardcoded pricing rules.
 */
function normalizePlanDef(raw, index = 0) {
    const rawId = String(raw.id || `plan_${index + 1}`).trim();
    const seedMatch = SUBSCRIPTION_PLANS.find((p) => p.id.toLowerCase() === rawId.toLowerCase());
    const defaults = buildDefaultPermissions(seedMatch);
    const currency = String(raw.currency || seedMatch?.currency || 'INR').trim().toUpperCase() || 'INR';
    const currencySymbol = resolveCurrencySymbol(currency, typeof raw.currencySymbol === 'string' ? raw.currencySymbol : seedMatch?.currencySymbol);
    const priceNum = Number(raw.price ?? raw.priceINR ?? seedMatch?.price ?? 0);
    const price = Number.isFinite(priceNum) && priceNum >= 0 ? priceNum : 0;
    const rawAnnual = Number(raw.annualPrice ?? raw.annualPriceINR ?? seedMatch?.annualPrice ?? price * 12);
    const annualPrice = Number.isFinite(rawAnnual) && rawAnnual >= 0 ? rawAnnual : price * 12;
    const durationNum = Number(raw.durationDays ?? seedMatch?.durationDays ?? 30);
    const durationDays = Number.isFinite(durationNum) && durationNum > 0 ? Math.round(durationNum) : 30;
    const rawQuotas = (raw.quotas && typeof raw.quotas === 'object'
        ? raw.quotas
        : {});
    const quotas = {
        maxStudents: normalizeQuotaNum(rawQuotas.maxStudents ?? raw.maxStudents, defaults.quotas.maxStudents),
        maxBatches: normalizeQuotaNum(rawQuotas.maxBatches ?? raw.maxBatches, defaults.quotas.maxBatches),
        maxStaff: normalizeQuotaNum(rawQuotas.maxStaff ?? raw.maxStaff, defaults.quotas.maxStaff),
        dailyBackupRestoreLimit: normalizeQuotaNum(rawQuotas.dailyBackupRestoreLimit ?? raw.dailyBackupRestoreLimit, defaults.quotas.dailyBackupRestoreLimit),
    };
    // -1 means Unlimited; do NOT coerce to default. normalizeQuotaNum already returns -1 for n < 0.
    const rawScreenPerms = (raw.screenPermissions && typeof raw.screenPermissions === 'object'
        ? raw.screenPermissions
        : {});
    const screenPermissions = {};
    for (const key of SCREEN_KEYS) {
        screenPermissions[key] = normalizeAccessMode(rawScreenPerms[key], defaults.screenPermissions[key]);
    }
    const rawFeaturePerms = (raw.featurePermissions && typeof raw.featurePermissions === 'object'
        ? raw.featurePermissions
        : {});
    const featurePermissions = {};
    for (const key of FEATURE_KEYS) {
        featurePermissions[key] = normalizeAccessMode(rawFeaturePerms[key], defaults.featurePermissions[key]);
    }
    const features = Array.isArray(raw.features)
        ? raw.features.filter((f) => typeof f === 'string' && f.trim().length > 0).map((f) => f.trim())
        : seedMatch?.features ?? [];
    const versionNum = Number(raw.version ?? seedMatch?.version ?? 1);
    const orderNum = Number(raw.displayOrder ?? seedMatch?.displayOrder ?? index + 1);
    return {
        id: rawId,
        version: Number.isFinite(versionNum) && versionNum >= 1 ? Math.floor(versionNum) : 1,
        name: String(raw.name || seedMatch?.name || rawId).trim(),
        description: String(raw.description ?? seedMatch?.description ?? '').trim(),
        price,
        annualPrice,
        priceINR: price,
        annualPriceINR: annualPrice,
        currency,
        currencySymbol,
        durationDays,
        isActive: typeof raw.isActive === 'boolean' ? raw.isActive : true,
        archived: typeof raw.archived === 'boolean' ? raw.archived : false,
        isTrialDefault: typeof raw.isTrialDefault === 'boolean' ? raw.isTrialDefault : (seedMatch?.isTrialDefault ?? false),
        displayOrder: Number.isFinite(orderNum) ? Math.floor(orderNum) : index + 1,
        badgeText: String(raw.badgeText ?? seedMatch?.badgeText ?? '').trim(),
        quotas,
        features,
        screenPermissions,
        featurePermissions,
        ...(typeof raw.createdAt === 'string' ? { createdAt: raw.createdAt } : {}),
        ...(typeof raw.updatedAt === 'string' ? { updatedAt: raw.updatedAt } : {}),
    };
}
async function resolvePlanCatalogDoc(firestore) {
    if (firestore) {
        try {
            const doc = await firestore.getDocument('system_config/plans');
            if (doc && Array.isArray(doc.plans) && doc.plans.length > 0) {
                const normalized = doc.plans
                    .filter((p) => Boolean(p && typeof p === 'object'))
                    .map((p, idx) => normalizePlanDef(p, idx))
                    .sort((a, b) => a.displayOrder - b.displayOrder);
                return {
                    plans: normalized,
                    plansVersion: typeof doc.plansVersion === 'number' ? doc.plansVersion : 1,
                    trialDurationDays: typeof doc.trialDurationDays === 'number' ? doc.trialDurationDays : 7,
                    updatedAt: doc.updatedAt,
                    updatedBy: doc.updatedBy,
                };
            }
        }
        catch {
            // Fallback cleanly to initial seed catalog on read error
        }
    }
    return {
        plans: SUBSCRIPTION_PLANS.map((p, i) => normalizePlanDef(p, i)),
        plansVersion: 1,
        trialDurationDays: 7,
    };
}
/**
 * Resolves subscription plans authoritatively from Firestore `system_config/plans`.
 * By default filters out archived or inactive plans unless explicitly requested by Admin views.
 */
async function resolveDynamicPlans(firestore, options = {}) {
    const catalog = await resolvePlanCatalogDoc(firestore);
    return catalog.plans.filter((p) => {
        if (!options.includeArchived && p.archived)
            return false;
        if (!options.includeInactive && !p.isActive)
            return false;
        return true;
    });
}
function findPlanById(plans, rawPlanId, options = {}) {
    const normalized = (rawPlanId || '').trim().toLowerCase();
    if (normalized) {
        const exact = plans.find((p) => p.id.toLowerCase() === normalized);
        if (exact && (options.allowInactiveOrArchived || (!exact.archived && exact.isActive))) {
            return exact;
        }
        // Legacy alias matching only when the exact dynamic ID is absent
        const aliasId = normalized === 'smart299' || normalized === 'smart'
            ? 'smart199'
            : normalized === 'core'
                ? 'core99'
                : normalized;
        const aliased = plans.find((p) => p.id.toLowerCase() === aliasId);
        if (aliased && (options.allowInactiveOrArchived || (!aliased.archived && aliased.isActive))) {
            return aliased;
        }
    }
    if (options.fallbackFirst) {
        return plans.find((p) => !p.archived && p.isActive) || plans[0] || null;
    }
    return null;
}
/**
 * Backward-compatible helper returning a valid plan match or fallback plan.
 */
function matchPlanById(plans, rawPlanId) {
    return (findPlanById(plans, rawPlanId, { allowInactiveOrArchived: true, fallbackFirst: true }) ||
        SUBSCRIPTION_PLANS[0]);
}
/**
 * Resolves the plan used for automatic 7-day trials dynamically from DB:
 * Prefers `isTrialDefault === true`, else highest-displayOrder active plan.
 */
async function resolveTrialPlan(firestore) {
    const activePlans = await resolveDynamicPlans(firestore, {
        includeArchived: false,
        includeInactive: false,
    });
    if (activePlans.length === 0) {
        return SUBSCRIPTION_PLANS[SUBSCRIPTION_PLANS.length - 1];
    }
    const explicit = activePlans.find((p) => p.isTrialDefault);
    if (explicit)
        return explicit;
    const byOrder = [...activePlans].sort((a, b) => b.displayOrder - a.displayOrder);
    return byOrder[0];
}
function sanitizePlanPayload(input, existing, defaultOrder = 1) {
    const rawId = typeof input.id === 'string' && input.id.trim().length > 0
        ? input.id.trim()
        : existing?.id;
    if (!rawId) {
        throw new AppError('Plan ID is required', 400, 'INVALID_PLAN_ID');
    }
    if (!/^[a-zA-Z0-9_-]{2,64}$/.test(rawId)) {
        throw new AppError('Plan ID must be 2–64 characters containing only letters, numbers, underscores, or hyphens', 400, 'INVALID_PLAN_ID');
    }
    const name = typeof input.name === 'string' ? input.name.trim() : existing?.name || '';
    if (!name) {
        throw new AppError('Plan name is required', 400, 'INVALID_PLAN_NAME');
    }
    const price = Number(input.price ?? input.priceINR ?? existing?.price);
    if (!Number.isFinite(price) || price < 1) {
        throw new AppError(`Plan price for ${name} must be at least 1`, 400, 'INVALID_PLAN_PRICE');
    }
    const rawAnnual = input.annualPrice ?? input.annualPriceINR;
    const parsedAnnual = rawAnnual !== undefined ? Number(rawAnnual) : existing?.annualPrice;
    const annualPrice = parsedAnnual !== undefined && Number.isFinite(parsedAnnual) && parsedAnnual >= 1
        ? parsedAnnual
        : Math.round(price * 12);
    const durationRaw = input.durationDays ?? existing?.durationDays ?? 30;
    const durationDays = Number(durationRaw);
    if (!Number.isFinite(durationDays) || durationDays < 1 || durationDays > 3650) {
        throw new AppError('Plan durationDays must be between 1 and 3650', 400, 'INVALID_DURATION');
    }
    // Reject arbitrary routes or unknown screen/feature keys/actions
    if (input.routes !== undefined || input.route_key !== undefined) {
        throw new AppError('Arbitrary routes cannot be configured on plans', 400, 'INVALID_PLAN_FIELD');
    }
    const allowedModes = new Set(['full', 'read_only', 'readonly', 'locked']);
    if (input.screenPermissions && typeof input.screenPermissions === 'object') {
        for (const [k, v] of Object.entries(input.screenPermissions)) {
            if (!SCREEN_KEYS.includes(k)) {
                throw new AppError(`Unknown screen permission key: ${k}`, 400, 'INVALID_SCREEN_KEY');
            }
            if (typeof v !== 'string' || !allowedModes.has(v.trim().toLowerCase())) {
                throw new AppError(`Invalid access mode for screen ${k}: ${String(v)}`, 400, 'INVALID_ACCESS_MODE');
            }
        }
    }
    if (input.featurePermissions && typeof input.featurePermissions === 'object') {
        for (const [k, v] of Object.entries(input.featurePermissions)) {
            if (!FEATURE_KEYS.includes(k)) {
                throw new AppError(`Unknown feature permission key: ${k}`, 400, 'INVALID_FEATURE_KEY');
            }
            if (typeof v !== 'string' || !allowedModes.has(v.trim().toLowerCase())) {
                throw new AppError(`Invalid access mode for feature ${k}: ${String(v)}`, 400, 'INVALID_ACCESS_MODE');
            }
        }
    }
    const rawQuotas = (input.quotas && typeof input.quotas === 'object' ? input.quotas : input);
    for (const qKey of ['maxStudents', 'maxBatches', 'maxStaff']) {
        if (rawQuotas[qKey] !== undefined) {
            const n = Number(rawQuotas[qKey]);
            if (!Number.isFinite(n) || (n < -1)) {
                throw new AppError(`Invalid quota value for ${qKey}: must be >= 0 or -1 for Unlimited`, 400, 'INVALID_QUOTA');
            }
        }
    }
    if (rawQuotas.dailyBackupRestoreLimit !== undefined) {
        const b = Number(rawQuotas.dailyBackupRestoreLimit);
        if (!Number.isFinite(b) || b < 0 || b > 100) {
            throw new AppError('dailyBackupRestoreLimit must be between 0 and 100', 400, 'INVALID_QUOTA');
        }
    }
    const now = nowIso();
    const merged = normalizePlanDef({
        ...existing,
        ...input,
        id: rawId,
        name,
        price,
        priceINR: price,
        annualPrice,
        annualPriceINR: annualPrice,
        durationDays: Math.round(durationDays),
        displayOrder: input.displayOrder ?? existing?.displayOrder ?? defaultOrder,
        version: existing ? existing.version + 1 : 1,
        createdAt: existing?.createdAt || now,
        updatedAt: now,
    }, defaultOrder - 1);
    return merged;
}
async function persistPlanCatalog(firestore, plans, plansVersion, adminUid, auditAction, auditDetails) {
    const sorted = [...plans].sort((a, b) => a.displayOrder - b.displayOrder);
    const now = nowIso();
    await firestore.setDocument('system_config/plans', {
        plans: sorted,
        plansVersion,
        trialDurationDays: 7,
        updatedAt: now,
        updatedBy: adminUid,
    }, false);
    await firestore.setDocument(`subscription_audit_logs/${Date.now()}_${auditAction.toLowerCase()}`, {
        action: auditAction,
        adminUid,
        plansVersion,
        ...auditDetails,
        timestamp: now,
    });
    return {
        plans: sorted,
        plansVersion,
        trialDurationDays: 7,
        updatedAt: now,
        updatedBy: adminUid,
    };
}
async function createDynamicPlan(firestore, input, adminUid) {
    const catalog = await resolvePlanCatalogDoc(firestore);
    const normalized = sanitizePlanPayload(input, undefined, catalog.plans.length + 1);
    if (catalog.plans.some((p) => p.id.toLowerCase() === normalized.id.toLowerCase())) {
        throw new ConflictError(`A subscription plan with ID '${normalized.id}' already exists`);
    }
    let plans = [...catalog.plans];
    if (normalized.isTrialDefault) {
        plans = plans.map((p) => ({ ...p, isTrialDefault: false }));
    }
    plans.push(normalized);
    const saved = await persistPlanCatalog(firestore, plans, catalog.plansVersion + 1, adminUid, 'PLAN_CREATED', { planId: normalized.id, planName: normalized.name, version: normalized.version });
    return { plan: normalized, catalog: saved };
}
async function updateDynamicPlan(firestore, planId, input, adminUid) {
    const catalog = await resolvePlanCatalogDoc(firestore);
    const idx = catalog.plans.findIndex((p) => p.id.toLowerCase() === planId.trim().toLowerCase());
    if (idx === -1) {
        throw new NotFoundError(`Subscription plan '${planId}' not found`);
    }
    const existing = catalog.plans[idx];
    const updated = sanitizePlanPayload({ ...input, id: existing.id }, existing, existing.displayOrder);
    let plans = catalog.plans.map((p, i) => (i === idx ? updated : p));
    if (updated.isTrialDefault) {
        plans = plans.map((p) => (p.id === updated.id ? p : { ...p, isTrialDefault: false }));
    }
    const saved = await persistPlanCatalog(firestore, plans, catalog.plansVersion + 1, adminUid, 'PLAN_UPDATED', { planId: updated.id, planName: updated.name, version: updated.version });
    return { plan: updated, catalog: saved };
}
async function duplicateDynamicPlan(firestore, sourcePlanId, adminUid, overrides = {}) {
    const catalog = await resolvePlanCatalogDoc(firestore);
    const source = catalog.plans.find((p) => p.id.toLowerCase() === sourcePlanId.trim().toLowerCase());
    if (!source) {
        throw new NotFoundError(`Source plan '${sourcePlanId}' not found`);
    }
    let candidateId = (overrides.id || `${source.id}_copy`).trim();
    let suffix = 2;
    while (catalog.plans.some((p) => p.id.toLowerCase() === candidateId.toLowerCase())) {
        candidateId = `${source.id}_copy_${suffix++}`;
    }
    const duplicated = sanitizePlanPayload({
        ...source,
        id: candidateId,
        name: (overrides.name || `${source.name} (Copy)`).trim(),
        isTrialDefault: false,
        archived: false,
        isActive: false,
        displayOrder: catalog.plans.length + 1,
    }, undefined, catalog.plans.length + 1);
    const plans = [...catalog.plans, duplicated];
    const saved = await persistPlanCatalog(firestore, plans, catalog.plansVersion + 1, adminUid, 'PLAN_DUPLICATED', { sourcePlanId: source.id, newPlanId: duplicated.id });
    return { plan: duplicated, catalog: saved };
}
async function setDynamicPlanStatus(firestore, planId, patch, adminUid) {
    const catalog = await resolvePlanCatalogDoc(firestore);
    const idx = catalog.plans.findIndex((p) => p.id.toLowerCase() === planId.trim().toLowerCase());
    if (idx === -1) {
        throw new NotFoundError(`Subscription plan '${planId}' not found`);
    }
    const target = catalog.plans[idx];
    const nextArchived = patch.archived !== undefined ? Boolean(patch.archived) : target.archived;
    const nextActive = nextArchived
        ? false
        : (patch.isActive !== undefined ? Boolean(patch.isActive) : target.isActive);
    // Prevent deactivating/archiving the last remaining active plan
    const otherActiveCount = catalog.plans.filter((p, i) => i !== idx && p.isActive && !p.archived).length;
    if ((!nextActive || nextArchived) && otherActiveCount === 0) {
        throw new AppError('Cannot deactivate or archive the last active subscription plan', 400, 'LAST_ACTIVE_PLAN');
    }
    const updated = {
        ...target,
        isActive: nextActive,
        archived: nextArchived,
        isTrialDefault: nextArchived ? false : target.isTrialDefault,
        version: target.version + 1,
        updatedAt: nowIso(),
    };
    const plans = catalog.plans.map((p, i) => (i === idx ? updated : p));
    const saved = await persistPlanCatalog(firestore, plans, catalog.plansVersion + 1, adminUid, nextArchived ? 'PLAN_ARCHIVED' : nextActive ? 'PLAN_ACTIVATED' : 'PLAN_DEACTIVATED', { planId: updated.id, isActive: updated.isActive, archived: updated.archived });
    return { plan: updated, catalog: saved };
}
async function deleteOrArchiveDynamicPlan(firestore, planId, adminUid, options = {}) {
    const catalog = await resolvePlanCatalogDoc(firestore);
    const idx = catalog.plans.findIndex((p) => p.id.toLowerCase() === planId.trim().toLowerCase());
    if (idx === -1) {
        throw new NotFoundError(`Subscription plan '${planId}' not found`);
    }
    const target = catalog.plans[idx];
    const otherActiveCount = catalog.plans.filter((p, i) => i !== idx && p.isActive && !p.archived).length;
    if (otherActiveCount === 0) {
        throw new AppError('Cannot delete or archive the last active subscription plan', 400, 'LAST_ACTIVE_PLAN');
    }
    // Check historical/active usage before allowing destructive deletion
    const [subsUsingPlan, paymentsUsingPlan, instUsingPlan] = await Promise.all([
        firestore
            .runQuery('subscriptions', [{ field: 'planId', op: 'EQUAL', value: target.id }], 1)
            .catch(() => []),
        firestore
            .runQuery('subscription_payments', [{ field: 'planId', op: 'EQUAL', value: target.id }], 1)
            .catch(() => []),
        firestore
            .runQuery('institutes', [{ field: 'planTier', op: 'EQUAL', value: target.id }], 1)
            .catch(() => []),
    ]);
    const isReferenced = subsUsingPlan.length > 0 || paymentsUsingPlan.length > 0 || instUsingPlan.length > 0;
    if (options.archiveOnly || isReferenced) {
        const { catalog: archivedCatalog } = await setDynamicPlanStatus(firestore, target.id, { archived: true, isActive: false }, adminUid);
        return { action: 'archived', catalog: archivedCatalog };
    }
    const remainingPlans = catalog.plans.filter((_, i) => i !== idx);
    const saved = await persistPlanCatalog(firestore, remainingPlans, catalog.plansVersion + 1, adminUid, 'PLAN_DELETED', { planId: target.id, planName: target.name });
    return { action: 'deleted', catalog: saved };
}
async function replaceDynamicPlans(firestore, rawPlans, adminUid) {
    const catalog = await resolvePlanCatalogDoc(firestore);
    const existingMap = new Map(catalog.plans.map((p) => [p.id.toLowerCase(), p]));
    const sanitizedPlans = rawPlans.map((raw, idx) => {
        const obj = (raw && typeof raw === 'object' ? raw : {});
        const rawId = typeof obj.id === 'string' ? obj.id.trim().toLowerCase() : '';
        const existing = existingMap.get(rawId);
        return sanitizePlanPayload(obj, existing, idx + 1);
    });
    // Preserve unique IDs
    const seen = new Set();
    for (const p of sanitizedPlans) {
        const key = p.id.toLowerCase();
        if (seen.has(key)) {
            throw new AppError(`Duplicate plan ID in payload: ${p.id}`, 400, 'DUPLICATE_PLAN_ID');
        }
        seen.add(key);
    }
    return persistPlanCatalog(firestore, sanitizedPlans, catalog.plansVersion + 1, adminUid, 'PLANS_UPDATED', { plansCount: sanitizedPlans.length });
}

// === src/subscription/feature-registry.ts ===
const ALWAYS_ACCESSIBLE_ROUTES = ['/profile', '/subscription'];
const CANONICAL_FEATURES = [
    // Screens (11)
    {
        feature_id: 'dashboard',
        feature_name: 'Dashboard',
        category: 'core',
        route_key: '/dashboard',
        feature_type: 'screen',
        supported_actions: ['view'],
        enabled: true,
        minimum_app_version: '1.0.0',
    },
    {
        feature_id: 'students',
        feature_name: 'Students',
        category: 'operations',
        route_key: '/students',
        feature_type: 'screen',
        supported_actions: ['view', 'create', 'edit', 'delete', 'export'],
        enabled: true,
        minimum_app_version: '1.0.0',
    },
    {
        feature_id: 'batches',
        feature_name: 'Batches',
        category: 'operations',
        route_key: '/batches',
        feature_type: 'screen',
        supported_actions: ['view', 'create', 'edit', 'delete'],
        enabled: true,
        minimum_app_version: '1.0.0',
    },
    {
        feature_id: 'attendance',
        feature_name: 'Attendance',
        category: 'operations',
        route_key: '/attendance',
        feature_type: 'screen',
        supported_actions: ['view', 'create', 'edit', 'export'],
        enabled: true,
        minimum_app_version: '1.0.0',
    },
    {
        feature_id: 'fees',
        feature_name: 'Fees',
        category: 'operations',
        route_key: '/fees',
        feature_type: 'screen',
        supported_actions: ['view', 'create', 'edit', 'export'],
        enabled: true,
        minimum_app_version: '1.0.0',
    },
    {
        feature_id: 'academics',
        feature_name: 'Academics',
        category: 'academics',
        route_key: '/academics',
        feature_type: 'screen',
        supported_actions: ['view', 'create', 'edit', 'delete'],
        enabled: true,
        minimum_app_version: '1.0.0',
    },
    {
        feature_id: 'notices',
        feature_name: 'Notices',
        category: 'communication',
        route_key: '/notices',
        feature_type: 'screen',
        supported_actions: ['view', 'create', 'edit', 'delete'],
        enabled: true,
        minimum_app_version: '1.0.0',
    },
    {
        feature_id: 'reports',
        feature_name: 'Reports',
        category: 'reports',
        route_key: '/reports',
        feature_type: 'screen',
        supported_actions: ['view', 'export'],
        enabled: true,
        minimum_app_version: '1.0.0',
    },
    {
        feature_id: 'staff',
        feature_name: 'Staff',
        category: 'administration',
        route_key: '/staff',
        feature_type: 'screen',
        supported_actions: ['view', 'create', 'edit', 'delete'],
        enabled: true,
        minimum_app_version: '1.0.0',
    },
    {
        feature_id: 'scheduling',
        feature_name: 'Scheduling',
        category: 'operations',
        route_key: '/scheduling',
        feature_type: 'screen',
        supported_actions: ['view', 'create', 'edit', 'delete'],
        enabled: true,
        minimum_app_version: '1.0.0',
    },
    {
        feature_id: 'settings',
        feature_name: 'Settings',
        category: 'administration',
        route_key: '/settings',
        feature_type: 'screen',
        supported_actions: ['view', 'edit', 'export'],
        enabled: true,
        minimum_app_version: '1.0.0',
    },
    // Features (12)
    {
        feature_id: 'cloudSync',
        feature_name: 'Cloud Synchronization',
        category: 'sync',
        route_key: null,
        feature_type: 'feature',
        supported_actions: ['view', 'create', 'edit', 'export'],
        enabled: true,
        minimum_app_version: '1.0.0',
    },
    {
        feature_id: 'multiDevice',
        feature_name: 'Multi-Device Access',
        category: 'sync',
        route_key: null,
        feature_type: 'feature',
        supported_actions: ['view'],
        enabled: true,
        minimum_app_version: '1.0.0',
    },
    {
        feature_id: 'feeStructures',
        feature_name: 'Batch Fee Structures',
        category: 'operations',
        route_key: '/fees',
        feature_type: 'feature',
        supported_actions: ['view', 'create', 'edit', 'delete'],
        enabled: true,
        minimum_app_version: '1.0.0',
    },
    {
        feature_id: 'pdfReceipts',
        feature_name: 'Custom Fee Receipts',
        category: 'reports',
        route_key: '/fees',
        feature_type: 'feature',
        supported_actions: ['view', 'export'],
        enabled: true,
        minimum_app_version: '1.0.0',
    },
    {
        feature_id: 'homework',
        feature_name: 'Homework & Submissions',
        category: 'academics',
        route_key: '/academics',
        feature_type: 'feature',
        supported_actions: ['view', 'create', 'edit', 'delete'],
        enabled: true,
        minimum_app_version: '1.0.0',
    },
    {
        feature_id: 'tests',
        feature_name: 'Tests & Medal Rank Lists',
        category: 'academics',
        route_key: '/academics',
        feature_type: 'feature',
        supported_actions: ['view', 'create', 'edit', 'delete'],
        enabled: true,
        minimum_app_version: '1.0.0',
    },
    {
        feature_id: 'studyMaterials',
        feature_name: 'Study Material Library',
        category: 'academics',
        route_key: '/academics',
        feature_type: 'feature',
        supported_actions: ['view', 'create', 'delete'],
        enabled: true,
        minimum_app_version: '1.0.0',
    },
    {
        feature_id: 'lessonPlans',
        feature_name: 'Chapters & Lesson Plans',
        category: 'academics',
        route_key: '/academics',
        feature_type: 'feature',
        supported_actions: ['view', 'create', 'edit', 'delete'],
        enabled: true,
        minimum_app_version: '1.0.0',
    },
    {
        feature_id: 'whatsappReports',
        feature_name: 'Automated WhatsApp Reports',
        category: 'communication',
        route_key: '/reports',
        feature_type: 'feature',
        supported_actions: ['view', 'export'],
        enabled: true,
        minimum_app_version: '1.0.0',
    },
    {
        feature_id: 'advancedPdfReports',
        feature_name: 'Institute Performance PDF Reports',
        category: 'reports',
        route_key: '/reports',
        feature_type: 'feature',
        supported_actions: ['view', 'export'],
        enabled: true,
        minimum_app_version: '1.0.0',
    },
    {
        feature_id: 'studentIdCards',
        feature_name: 'Student ID Card Generator',
        category: 'administration',
        route_key: '/students',
        feature_type: 'feature',
        supported_actions: ['view', 'export'],
        enabled: true,
        minimum_app_version: '1.0.0',
    },
    {
        feature_id: 'meritCertificates',
        feature_name: 'Academic Merit Certificates',
        category: 'reports',
        route_key: '/reports',
        feature_type: 'feature',
        supported_actions: ['view', 'export'],
        enabled: true,
        minimum_app_version: '1.0.0',
    },
];
function isKnownFeatureId(featureId) {
    return (SCREEN_KEYS.includes(featureId) ||
        FEATURE_KEYS.includes(featureId));
}
/**
 * Compares dotted semantic version strings (`a < b` returns -1, `a == b` 0, `a > b` 1).
 */
function compareSemver(a, b) {
    const pa = a.split('+')[0].split('-')[0].split('.').map((n) => parseInt(n, 10) || 0);
    const pb = b.split('+')[0].split('-')[0].split('.').map((n) => parseInt(n, 10) || 0);
    const len = Math.max(pa.length, pb.length, 3);
    for (let i = 0; i < len; i++) {
        const va = pa[i] ?? 0;
        const vb = pb[i] ?? 0;
        if (va < vb)
            return -1;
        if (va > vb)
            return 1;
    }
    return 0;
}
async function resolveFeatureRegistry(firestore) {
    let overrides = {};
    if (firestore) {
        try {
            const doc = await firestore.getDocument('system_config/features');
            if (doc?.features && typeof doc.features === 'object') {
                overrides = doc.features;
            }
        }
        catch {
            // Fail open to canonical defaults on read error
        }
    }
    return CANONICAL_FEATURES.map((base) => {
        const ov = overrides[base.feature_id];
        if (!ov || typeof ov !== 'object') {
            return { ...base, supported_actions: [...base.supported_actions] };
        }
        return {
            ...base,
            supported_actions: [...base.supported_actions],
            feature_name: typeof ov.feature_name === 'string' && ov.feature_name.trim().length > 0
                ? ov.feature_name.trim()
                : base.feature_name,
            enabled: typeof ov.enabled === 'boolean' ? ov.enabled : base.enabled,
            minimum_app_version: typeof ov.minimum_app_version === 'string' && ov.minimum_app_version.trim().length > 0
                ? ov.minimum_app_version.trim()
                : base.minimum_app_version,
        };
    });
}
function isValidSemver(version) {
    return /^\d+\.\d+\.\d+$/.test(version.trim());
}
async function updateGlobalFeatureOverrides(firestore, updates, adminUid) {
    const existingDoc = await firestore
        .getDocument('system_config/features')
        .catch(() => null);
    const previousValue = {
        ...(existingDoc?.features || {}),
    };
    const merged = {
        ...previousValue,
    };
    const updatedKeys = [];
    for (const [featureId, patch] of Object.entries(updates)) {
        if (!isKnownFeatureId(featureId)) {
            throw new AppError(`Unknown feature ID: ${featureId}`, 400, 'INVALID_FEATURE_ID');
        }
        if (!patch || typeof patch !== 'object' || Array.isArray(patch)) {
            throw new AppError(`Invalid update payload for feature: ${featureId}`, 400, 'INVALID_INPUT');
        }
        const patchRecord = patch;
        if (patchRecord.route_key !== undefined) {
            throw new AppError('Route keys are immutable and cannot be modified remotely', 400, 'IMMUTABLE_FIELD');
        }
        if (patchRecord.supported_actions !== undefined) {
            const def = CANONICAL_FEATURES.find((f) => f.feature_id === featureId);
            const allowed = def ? def.supported_actions : [];
            if (!Array.isArray(patchRecord.supported_actions) ||
                patchRecord.supported_actions.some((a) => !allowed.includes(String(a)))) {
                throw new AppError(`Unsupported action in supported_actions for ${featureId}`, 400, 'UNSUPPORTED_ACTION');
            }
        }
        if (patch.minimum_app_version !== undefined) {
            if (typeof patch.minimum_app_version !== 'string' || !isValidSemver(patch.minimum_app_version)) {
                throw new AppError(`Invalid minimum_app_version for ${featureId}: expected semantic version X.Y.Z`, 400, 'INVALID_VERSION');
            }
        }
        const prev = merged[featureId] || {};
        merged[featureId] = {
            ...prev,
            ...(typeof patch.enabled === 'boolean' ? { enabled: patch.enabled } : {}),
            ...(typeof patch.feature_name === 'string' && patch.feature_name.trim().length > 0
                ? { feature_name: patch.feature_name.trim() }
                : {}),
            ...(typeof patch.minimum_app_version === 'string'
                ? { minimum_app_version: patch.minimum_app_version.trim() }
                : {}),
        };
        updatedKeys.push(featureId);
    }
    await firestore.setDocument('system_config/features', {
        features: merged,
        updatedAt: nowIso(),
        updatedBy: adminUid,
    });
    const features = await resolveFeatureRegistry(firestore);
    return {
        features,
        previousValue,
        newValue: merged,
        updatedKeys,
    };
}
function normalizeInstituteRestriction(raw) {
    if (raw === true) {
        return { restricted: true, reason: 'restricted_by_admin' };
    }
    if (typeof raw === 'string' && raw.trim().length > 0) {
        return { restricted: true, reason: raw.trim() };
    }
    if (raw && typeof raw === 'object') {
        const obj = raw;
        const restricted = obj.restricted === true;
        const expiresAt = typeof obj.expiresAt === 'string' && obj.expiresAt.trim().length > 0
            ? obj.expiresAt.trim()
            : null;
        if (restricted && expiresAt) {
            const expMs = Date.parse(expiresAt);
            if (Number.isFinite(expMs) && expMs <= Date.now()) {
                // Temporary restriction expired: restore only manual restriction
                return { restricted: false, expiresAt };
            }
        }
        const reason = typeof obj.reason === 'string' && obj.reason.trim().length > 0
            ? obj.reason.trim()
            : undefined;
        return {
            restricted,
            reason,
            ...(expiresAt ? { expiresAt } : {}),
            ...(typeof obj.createdBy === 'string' ? { createdBy: obj.createdBy } : {}),
            ...(typeof obj.createdAt === 'string' ? { createdAt: obj.createdAt } : {}),
        };
    }
    return { restricted: false };
}
function actionsForAccessMode(supported, mode) {
    if (mode === 'full')
        return [...supported];
    if (mode === 'read_only')
        return supported.includes('view') ? ['view'] : [];
    return [];
}
function quotaForFeature(featureId, quotas) {
    if (featureId === 'students') {
        return {
            limit: quotas.maxStudents,
            unlimited: quotas.maxStudents < 0 || quotas.maxStudents >= 999999,
        };
    }
    if (featureId === 'batches') {
        return {
            limit: quotas.maxBatches,
            unlimited: quotas.maxBatches < 0 || quotas.maxBatches >= 999999,
        };
    }
    if (featureId === 'staff') {
        return {
            limit: quotas.maxStaff,
            unlimited: quotas.maxStaff < 0 || quotas.maxStaff >= 999999,
        };
    }
    if (featureId === 'cloudSync') {
        return {
            limit: quotas.dailyBackupRestoreLimit,
            unlimited: false,
        };
    }
    return undefined;
}
/**
 * Resolves effective feature & screen entitlements using strict precedence:
 * 1. App/platform compatibility (`minimum_app_version`)
 * 2. Global feature enablement (`system_config/features`)
 * 3. Plan entitlement (`screenPermissions` / `featurePermissions`)
 * 4. Institute-specific admin restriction (`institutes/{id}.restrictedFeatures`)
 * 5. User permissions (reserved hook)
 */
function resolveEffectiveEntitlements(params) {
    const { registry, screenPermissions, featurePermissions, quotas, instituteRestrictions, appVersion, isSubscriptionValid, } = params;
    const effectiveEntitlements = {};
    const effectiveScreens = { ...screenPermissions };
    const effectiveFeatures = { ...featurePermissions };
    for (const def of registry) {
        const id = def.feature_id;
        const planAllowed = def.feature_type === 'screen'
            ? (screenPermissions[id] ?? 'locked')
            : (featurePermissions[id] ?? 'locked');
        const globallyEnabled = def.enabled !== false;
        const instRest = instituteRestrictions
            ? normalizeInstituteRestriction(instituteRestrictions[id])
            : { restricted: false };
        let effectiveAccess = planAllowed;
        let restrictionReason = null;
        // 1. App/platform compatibility
        if (appVersion && appVersion.trim().length > 0 && compareSemver(appVersion.trim(), def.minimum_app_version) < 0) {
            effectiveAccess = 'locked';
            restrictionReason = 'app_update_required';
        }
        // 2. Global feature enablement
        else if (!globallyEnabled) {
            effectiveAccess = 'locked';
            restrictionReason = 'globally_disabled';
        }
        // 4. Institute-specific admin restriction overrides plan access
        else if (instRest.restricted) {
            effectiveAccess = 'locked';
            restrictionReason = instRest.reason || 'restricted_by_admin';
        }
        // 3. Plan entitlement / subscription status
        else if (planAllowed === 'locked') {
            restrictionReason = isSubscriptionValid ? 'plan_excluded' : 'subscription_required';
        }
        else if (planAllowed === 'read_only') {
            restrictionReason = isSubscriptionValid ? 'plan_read_only' : 'subscription_read_only';
        }
        if (def.feature_type === 'screen' && SCREEN_KEYS.includes(id)) {
            effectiveScreens[id] = effectiveAccess;
        }
        else if (def.feature_type === 'feature' && FEATURE_KEYS.includes(id)) {
            effectiveFeatures[id] = effectiveAccess;
        }
        const quota = quotaForFeature(id, quotas);
        effectiveEntitlements[id] = {
            feature_id: id,
            plan_allowed: planAllowed,
            globally_enabled: globallyEnabled,
            institute_restricted: instRest.restricted,
            effective_access: effectiveAccess,
            allowed_actions: actionsForAccessMode(def.supported_actions, effectiveAccess),
            restriction_reason: restrictionReason,
            ...(quota ? { quota } : {}),
        };
    }
    return {
        effectiveEntitlements,
        effectiveScreens,
        effectiveFeatures,
    };
}

// === src/subscription/app-config.ts ===
const ESSENTIAL_MAINTENANCE_ROUTES = ['/profile', '/subscription', '/settings'];
const REGISTERED_APP_CONFIG_KEYS = new Set([
    'minimumSupportedAppVersion',
    'latestRecommendedAppVersion',
    'forceUpdate',
    'maintenanceMode',
    'maintenanceMessage',
    'supportEmail',
    'supportPhone',
    'supportWhatsapp',
    'helpUrl',
    'defaultDailyBackupLimit',
    'backupRetentionDays',
]);
const DEFAULT_APP_CONFIG = {
    minimumSupportedAppVersion: '1.0.0',
    latestRecommendedAppVersion: '1.0.0',
    forceUpdate: false,
    maintenanceMode: false,
    maintenanceMessage: '',
    supportEmail: '',
    supportPhone: '',
    supportWhatsapp: '',
    helpUrl: '',
    defaultDailyBackupLimit: DEFAULT_DAILY_BACKUP_RESTORE_LIMIT,
    backupRetentionDays: 90,
    essentialMaintenanceRoutes: ESSENTIAL_MAINTENANCE_ROUTES,
};
function isValidHttpUrl(val) {
    try {
        const parsed = new URL(val);
        return parsed.protocol === 'https:' || parsed.protocol === 'http:';
    }
    catch {
        return false;
    }
}
async function resolveAppConfig(firestore) {
    if (!firestore)
        return { ...DEFAULT_APP_CONFIG };
    try {
        const doc = await firestore.getDocument('system_config/app_config');
        if (!doc)
            return { ...DEFAULT_APP_CONFIG };
        return {
            minimumSupportedAppVersion: typeof doc.minimumSupportedAppVersion === 'string' && isValidSemver(doc.minimumSupportedAppVersion)
                ? doc.minimumSupportedAppVersion
                : DEFAULT_APP_CONFIG.minimumSupportedAppVersion,
            latestRecommendedAppVersion: typeof doc.latestRecommendedAppVersion === 'string' && isValidSemver(doc.latestRecommendedAppVersion)
                ? doc.latestRecommendedAppVersion
                : DEFAULT_APP_CONFIG.latestRecommendedAppVersion,
            forceUpdate: doc.forceUpdate === true,
            maintenanceMode: doc.maintenanceMode === true,
            maintenanceMessage: typeof doc.maintenanceMessage === 'string' ? doc.maintenanceMessage : '',
            supportEmail: typeof doc.supportEmail === 'string' ? doc.supportEmail : '',
            supportPhone: typeof doc.supportPhone === 'string' ? doc.supportPhone : '',
            supportWhatsapp: typeof doc.supportWhatsapp === 'string' ? doc.supportWhatsapp : '',
            helpUrl: typeof doc.helpUrl === 'string' ? doc.helpUrl : '',
            defaultDailyBackupLimit: typeof doc.defaultDailyBackupLimit === 'number' &&
                doc.defaultDailyBackupLimit >= 0 &&
                doc.defaultDailyBackupLimit <= 100
                ? Math.floor(doc.defaultDailyBackupLimit)
                : DEFAULT_APP_CONFIG.defaultDailyBackupLimit,
            backupRetentionDays: typeof doc.backupRetentionDays === 'number' &&
                doc.backupRetentionDays >= 7 &&
                doc.backupRetentionDays <= 3650
                ? Math.floor(doc.backupRetentionDays)
                : DEFAULT_APP_CONFIG.backupRetentionDays,
            essentialMaintenanceRoutes: ESSENTIAL_MAINTENANCE_ROUTES,
            updatedAt: doc.updatedAt,
            updatedBy: doc.updatedBy,
        };
    }
    catch {
        return { ...DEFAULT_APP_CONFIG };
    }
}
async function updateAppConfig(firestore, patch, adminUid) {
    for (const key of Object.keys(patch)) {
        if (!REGISTERED_APP_CONFIG_KEYS.has(key)) {
            throw new AppError(`Unknown or disallowed app configuration key: ${key}`, 400, 'INVALID_CONFIG_KEY');
        }
    }
    const current = await resolveAppConfig(firestore);
    const next = { ...current };
    if (patch.minimumSupportedAppVersion !== undefined) {
        if (typeof patch.minimumSupportedAppVersion !== 'string' || !isValidSemver(patch.minimumSupportedAppVersion)) {
            throw new AppError('minimumSupportedAppVersion must be semantic version X.Y.Z', 400, 'INVALID_VERSION');
        }
        next.minimumSupportedAppVersion = patch.minimumSupportedAppVersion.trim();
    }
    if (patch.latestRecommendedAppVersion !== undefined) {
        if (typeof patch.latestRecommendedAppVersion !== 'string' || !isValidSemver(patch.latestRecommendedAppVersion)) {
            throw new AppError('latestRecommendedAppVersion must be semantic version X.Y.Z', 400, 'INVALID_VERSION');
        }
        next.latestRecommendedAppVersion = patch.latestRecommendedAppVersion.trim();
    }
    if (patch.maintenanceMode !== undefined) {
        if (typeof patch.maintenanceMode !== 'boolean') {
            throw new AppError('maintenanceMode must be a boolean', 400, 'INVALID_INPUT');
        }
        next.maintenanceMode = patch.maintenanceMode;
    }
    if (patch.maintenanceMessage !== undefined) {
        if (typeof patch.maintenanceMessage !== 'string' || patch.maintenanceMessage.length > 500) {
            throw new AppError('maintenanceMessage must be a string up to 500 characters', 400, 'INVALID_INPUT');
        }
        next.maintenanceMessage = patch.maintenanceMessage.trim();
    }
    if (patch.supportEmail !== undefined) {
        if (typeof patch.supportEmail !== 'string') {
            throw new AppError('supportEmail must be a string', 400, 'INVALID_INPUT');
        }
        const em = patch.supportEmail.trim();
        if (em && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em)) {
            throw new AppError('supportEmail must be a valid email address', 400, 'INVALID_EMAIL');
        }
        next.supportEmail = em;
    }
    if (patch.supportPhone !== undefined) {
        if (typeof patch.supportPhone !== 'string' || patch.supportPhone.length > 30) {
            throw new AppError('supportPhone must be a string up to 30 characters', 400, 'INVALID_INPUT');
        }
        next.supportPhone = patch.supportPhone.trim();
    }
    if (patch.supportWhatsapp !== undefined) {
        if (typeof patch.supportWhatsapp !== 'string' || patch.supportWhatsapp.length > 30) {
            throw new AppError('supportWhatsapp must be a string up to 30 characters', 400, 'INVALID_INPUT');
        }
        next.supportWhatsapp = patch.supportWhatsapp.trim();
    }
    if (patch.forceUpdate !== undefined) {
        if (typeof patch.forceUpdate !== 'boolean') {
            throw new AppError('forceUpdate must be a boolean', 400, 'INVALID_INPUT');
        }
        next.forceUpdate = patch.forceUpdate;
    }
    if (patch.helpUrl !== undefined) {
        if (typeof patch.helpUrl !== 'string') {
            throw new AppError('helpUrl must be a string', 400, 'INVALID_INPUT');
        }
        const url = patch.helpUrl.trim();
        if (url && !isValidHttpUrl(url)) {
            throw new AppError('helpUrl must be a valid http:// or https:// URL', 400, 'INVALID_URL');
        }
        next.helpUrl = url;
    }
    if (patch.defaultDailyBackupLimit !== undefined) {
        const num = Number(patch.defaultDailyBackupLimit);
        if (!Number.isInteger(num) || num < 0 || num > 100) {
            throw new AppError('defaultDailyBackupLimit must be an integer between 0 and 100', 400, 'INVALID_QUOTA');
        }
        next.defaultDailyBackupLimit = num;
    }
    if (patch.backupRetentionDays !== undefined) {
        const days = Number(patch.backupRetentionDays);
        if (!Number.isInteger(days) || days < 7 || days > 3650) {
            throw new AppError('backupRetentionDays must be an integer between 7 and 3650', 400, 'INVALID_QUOTA');
        }
        next.backupRetentionDays = days;
    }
    const now = nowIso();
    next.updatedAt = now;
    next.updatedBy = adminUid;
    next.essentialMaintenanceRoutes = ESSENTIAL_MAINTENANCE_ROUTES;
    await firestore.setDocument('system_config/app_config', next);
    await firestore.setDocument(`subscription_audit_logs/log_${Date.now()}_cfg`, {
        action: 'APP_CONFIG_UPDATED',
        performedBy: adminUid,
        oldValue: JSON.stringify(current),
        newValue: JSON.stringify(next),
        reason: 'Admin updated application configuration',
        timestamp: now,
    });
    return next;
}

// === src/subscription/announcements.ts ===
const AnnouncementTargetType = {
    all: 'all',
    selected: 'selected',
    plan: 'plan',
    trial: 'trial',
    active: 'active',
    expired_or_revoked: 'expired_or_revoked',
    expiring_soon: 'expiring_soon',
};
const AnnouncementTargetTypeValues = [
    'all',
    'selected',
    'plan',
    'trial',
    'active',
    'expired_or_revoked',
    'expiring_soon',
];
const VALID_TYPES = new Set(['announcement', 'maintenance', 'subscription_reminder']);
const VALID_PRIORITIES = new Set(['low', 'normal', 'high']);
const VALID_STATUSES = new Set(['draft', 'scheduled', 'published', 'expired', 'cancelled']);
const VALID_TARGET_TYPES = new Set([
    'all',
    'selected',
    'plan',
    'trial',
    'active',
    'expired_or_revoked',
    'expiring_soon',
]);
const VALID_DELIVERY_CHANNELS = new Set(['in_app', 'fcm', 'both']);
const DEFAULT_EXPIRING_WITHIN_DAYS = 7;
const PUSH_BATCH_SIZE = 10;
const MAX_SUBREQUESTS_PER_BATCH = 32;
const MAX_QUEUE_RETRY_ROUNDS = 3;
function sanitizeText(raw) {
    return raw.replace(/[<>]/g, '').trim();
}
function normalizeTargetType(raw) {
    const str = typeof raw === 'string' ? raw.trim() : 'all';
    return VALID_TARGET_TYPES.has(str) ? str : 'all';
}
function normalizeDeliveryChannel(raw, fallback = 'in_app') {
    const str = typeof raw === 'string' ? raw.trim() : '';
    return VALID_DELIVERY_CHANNELS.has(str) ? str : fallback;
}
function normalizeExpiringWithinDays(raw, fallback = DEFAULT_EXPIRING_WITHIN_DAYS) {
    if (raw === null || raw === undefined || raw === '')
        return fallback;
    const parsed = Number(raw);
    if (!Number.isFinite(parsed))
        return fallback;
    return Math.max(1, Math.min(90, Math.round(parsed)));
}
function includesPush(channel) {
    return channel === 'fcm' || channel === 'both';
}
function resolveInstituteTargetContext(inst, sub) {
    const instituteId = String(inst.instituteId || inst._id || inst.id || '').trim();
    const planId = String(sub?.planId || sub?.planTier || inst.planTier || inst.planId || 'free')
        .trim()
        .toLowerCase();
    const subscriptionStatus = String(sub?.status || inst.licenseStatus || inst.subscriptionStatus || 'unsubscribed')
        .trim()
        .toLowerCase();
    const expiresAtRaw = sub?.endAt ||
        sub?.validUntil ||
        inst.trialEndsAt ||
        inst.subscriptionEndsAt ||
        inst.subscriptionExpiresAt ||
        inst.validUntil ||
        inst.licenseValidUntil ||
        null;
    const expiresAt = typeof expiresAtRaw === 'string' && Number.isFinite(Date.parse(expiresAtRaw))
        ? new Date(expiresAtRaw).toISOString()
        : null;
    const ownerUidRaw = inst.ownerUid || inst.uid || inst.adminUid || inst.createdBy || null;
    const ownerUid = typeof ownerUidRaw === 'string' && ownerUidRaw.trim() ? ownerUidRaw.trim() : null;
    return { instituteId, planId, subscriptionStatus, expiresAt, ownerUid };
}
function matchesTargetContext(targetType, targetInstituteIds, targetPlanIds, ctx, expiringWithinDays = DEFAULT_EXPIRING_WITHIN_DAYS, nowMs = Date.now()) {
    switch (targetType) {
        case 'all':
            return true;
        case 'selected':
            return Boolean(ctx.instituteId) && targetInstituteIds.includes(ctx.instituteId);
        case 'plan': {
            const normalizedPlans = targetPlanIds.map((p) => p.trim().toLowerCase()).filter(Boolean);
            return normalizedPlans.length > 0 && normalizedPlans.includes(ctx.planId);
        }
        case 'trial':
            return ctx.subscriptionStatus === 'trial';
        case 'active':
            return ctx.subscriptionStatus === 'active';
        case 'expired_or_revoked':
            return (ctx.subscriptionStatus === 'expired' ||
                ctx.subscriptionStatus === 'cancelled' ||
                ctx.subscriptionStatus === 'revoked');
        case 'expiring_soon': {
            if (ctx.subscriptionStatus !== 'active' && ctx.subscriptionStatus !== 'trial')
                return false;
            if (!ctx.expiresAt)
                return false;
            const expiresMs = Date.parse(ctx.expiresAt);
            if (!Number.isFinite(expiresMs) || expiresMs <= nowMs)
                return false;
            const daysLeft = Math.ceil((expiresMs - nowMs) / (24 * 60 * 60 * 1000));
            return daysLeft <= expiringWithinDays;
        }
        default:
            return false;
    }
}
function normalizeAnnouncement(r, nowMs = Date.now()) {
    const endsAt = typeof r.endsAt === 'string' ? r.endsAt : null;
    const rawStatus = (typeof r.status === 'string' ? r.status : 'draft');
    const isExpired = endsAt &&
        Number.isFinite(Date.parse(endsAt)) &&
        Date.parse(endsAt) <= nowMs &&
        (rawStatus === 'published' || rawStatus === 'scheduled');
    return {
        id: String(r.id || r._id || ''),
        title: String(r.title || ''),
        message: String(r.message || ''),
        type: (VALID_TYPES.has(String(r.type)) ? r.type : 'announcement'),
        priority: (VALID_PRIORITIES.has(String(r.priority)) ? r.priority : 'normal'),
        targetType: normalizeTargetType(r.targetType),
        targetInstituteIds: Array.isArray(r.targetInstituteIds)
            ? r.targetInstituteIds.map(String)
            : [],
        targetPlanIds: Array.isArray(r.targetPlanIds) ? r.targetPlanIds.map(String) : [],
        status: isExpired ? 'expired' : rawStatus,
        isActive: r.isActive !== false,
        dismissible: r.dismissible !== false,
        startsAt: typeof r.startsAt === 'string' ? r.startsAt : null,
        endsAt,
        deliveryChannel: normalizeDeliveryChannel(r.deliveryChannel, 'in_app'),
        expiringWithinDays: normalizeExpiringWithinDays(r.expiringWithinDays),
        createdBy: String(r.createdBy || ''),
        createdAt: String(r.createdAt || ''),
        updatedAt: String(r.updatedAt || ''),
        publishedAt: typeof r.publishedAt === 'string' ? r.publishedAt : null,
        pushStatus: (['not_requested', 'pending', 'queued', 'sending', 'sent', 'partial', 'failed', 'skipped'].includes(String(r.pushStatus))
            ? r.pushStatus
            : 'not_requested'),
        pushSentAt: typeof r.pushSentAt === 'string' ? r.pushSentAt : null,
        pushRecipients: Number(r.pushRecipients) || 0,
        pushDeviceCount: Number(r.pushDeviceCount) || 0,
        pushDelivered: Number(r.pushDelivered) || 0,
        pushFailed: Number(r.pushFailed) || 0,
        lastPushError: typeof r.lastPushError === 'string' ? r.lastPushError : null,
    };
}
async function listAllCollectionDocs(firestore, collectionId, maxPages = 25) {
    const maybeList = firestore.listDocuments;
    if (typeof maybeList === 'function') {
        const out = [];
        let pageToken;
        for (let page = 0; page < maxPages; page++) {
            const resp = await maybeList.call(firestore, collectionId, 300, pageToken);
            if (Array.isArray(resp.documents) && resp.documents.length > 0) {
                out.push(...resp.documents);
            }
            if (!resp.nextPageToken)
                break;
            pageToken = resp.nextPageToken;
        }
        if (out.length > 0)
            return out;
    }
    return firestore.runQuery(collectionId, [], 5000).catch(() => []);
}
async function listAnnouncements(firestore, limit = 100) {
    const rows = await firestore.runQuery('system_announcements', [], limit).catch(() => []);
    const nowMs = Date.now();
    return rows.map((r) => normalizeAnnouncement(r, nowMs));
}
async function resolveSubscriptionForInstitute(firestore, instituteId, inst) {
    const activeSubId = inst?.activeSubscriptionId ? String(inst.activeSubscriptionId) : '';
    if (activeSubId) {
        const sub = await firestore
            .getDocument(`subscriptions/${activeSubId}`)
            .catch(() => null);
        if (sub)
            return sub;
    }
    const subs = await firestore
        .runQuery('subscriptions', [{ field: 'instituteId', op: 'EQUAL', value: instituteId }], 5)
        .catch(() => []);
    return subs[0] || null;
}
async function resolveMatchedInstitutes(firestore, targetType, targetInstituteIds, targetPlanIds, expiringWithinDays, preloaded) {
    const nowMs = Date.now();
    if (targetType === 'selected') {
        const matched = [];
        for (const rawId of targetInstituteIds) {
            const instituteId = String(rawId || '').trim();
            if (!instituteId)
                continue;
            const inst = await firestore
                .getDocument(`institutes/${instituteId}`)
                .catch(() => null);
            if (!inst)
                continue;
            const sub = await resolveSubscriptionForInstitute(firestore, instituteId, inst);
            const ctx = resolveInstituteTargetContext({ ...inst, instituteId }, sub);
            if (matchesTargetContext(targetType, targetInstituteIds, targetPlanIds, ctx, expiringWithinDays, nowMs)) {
                const instTokens = new Set();
                collectTokens(inst, instTokens);
                matched.push({ ...ctx, name: String(inst.name || instituteId), preloadedTokens: Array.from(instTokens) });
            }
        }
        return matched;
    }
    const [institutes, subscriptions] = preloaded
        ? [preloaded.institutes, preloaded.subscriptions]
        : await Promise.all([
            listAllCollectionDocs(firestore, 'institutes'),
            listAllCollectionDocs(firestore, 'subscriptions'),
        ]);
    const subById = new Map();
    const subByInst = new Map();
    for (const s of subscriptions) {
        const sid = String(s.id || s._id || '');
        if (sid)
            subById.set(sid, s);
        const iid = String(s.instituteId || '');
        if (iid && !subByInst.has(iid))
            subByInst.set(iid, s);
    }
    const matched = [];
    for (const inst of institutes) {
        const iid = String(inst.instituteId || inst._id || inst.id || '').trim();
        if (!iid)
            continue;
        const activeSubId = inst.activeSubscriptionId ? String(inst.activeSubscriptionId) : '';
        const sub = (activeSubId ? subById.get(activeSubId) : null) || subByInst.get(iid) || null;
        const ctx = resolveInstituteTargetContext(inst, sub);
        if (matchesTargetContext(targetType, targetInstituteIds, targetPlanIds, ctx, expiringWithinDays, nowMs)) {
            const instTokens = new Set();
            collectTokens(inst, instTokens);
            matched.push({ ...ctx, name: String(inst.name || iid), preloadedTokens: Array.from(instTokens) });
        }
    }
    return matched;
}
async function listActiveAnnouncementsForInstitute(firestore, instituteId) {
    const all = await listAnnouncements(firestore, 100);
    const nowMs = Date.now();
    let targetCtx = {
        instituteId: instituteId || '',
        planId: 'free',
        subscriptionStatus: 'unsubscribed',
        expiresAt: null,
        ownerUid: null,
    };
    const needsSubscriptionContext = all.some((a) => a.targetType === 'plan' ||
        a.targetType === 'trial' ||
        a.targetType === 'active' ||
        a.targetType === 'expired_or_revoked' ||
        a.targetType === 'expiring_soon');
    if (instituteId && needsSubscriptionContext) {
        const inst = await firestore
            .getDocument(`institutes/${instituteId}`)
            .catch(() => null);
        const sub = await resolveSubscriptionForInstitute(firestore, instituteId, inst);
        targetCtx = resolveInstituteTargetContext(inst || { instituteId }, sub);
    }
    return all.filter((a) => {
        if (!a.isActive)
            return false;
        if (a.status === 'cancelled' || a.status === 'expired' || a.status === 'draft') {
            return false;
        }
        // FCM-only announcements are delivered as Android push, not in the in-app feed.
        if (a.deliveryChannel === 'fcm')
            return false;
        if (a.startsAt && Number.isFinite(Date.parse(a.startsAt)) && Date.parse(a.startsAt) > nowMs) {
            return false;
        }
        if (a.endsAt && Number.isFinite(Date.parse(a.endsAt)) && Date.parse(a.endsAt) <= nowMs) {
            return false;
        }
        if (a.targetType === 'all')
            return true;
        if (!instituteId)
            return false;
        return matchesTargetContext(a.targetType, a.targetInstituteIds, a.targetPlanIds, targetCtx, a.expiringWithinDays, nowMs);
    });
}
async function previewAnnouncementAudience(firestore, input) {
    const targetType = normalizeTargetType(input.targetType);
    const deliveryChannel = normalizeDeliveryChannel(input.deliveryChannel, 'in_app');
    const expiringWithinDays = normalizeExpiringWithinDays(input.expiringWithinDays);
    const targetInstituteIds = Array.isArray(input.targetInstituteIds)
        ? Array.from(new Set(input.targetInstituteIds.map((x) => String(x).trim()).filter(Boolean)))
        : [];
    const targetPlanIds = Array.isArray(input.targetPlanIds) && input.targetPlanIds.length > 0
        ? Array.from(new Set(input.targetPlanIds.map((x) => String(x).trim()).filter(Boolean)))
        : typeof input.targetPlanId === 'string' && input.targetPlanId.trim()
            ? [input.targetPlanId.trim()]
            : [];
    const [institutes, subscriptions] = await Promise.all([
        listAllCollectionDocs(firestore, 'institutes'),
        listAllCollectionDocs(firestore, 'subscriptions'),
    ]);
    const matched = await resolveMatchedInstitutes(firestore, targetType, targetInstituteIds, targetPlanIds, expiringWithinDays, { institutes, subscriptions });
    // Estimate registered FCM device tokens cleanly without exceeding subrequest budgets.
    const tokenSet = new Set();
    const missingRoot = [];
    for (const m of matched) {
        if (Array.isArray(m.preloadedTokens) && m.preloadedTokens.length > 0) {
            for (const t of m.preloadedTokens)
                tokenSet.add(t);
        }
        else {
            missingRoot.push(m);
        }
    }
    const probeTargets = missingRoot.slice(0, 15);
    if (probeTargets.length > 0) {
        const probed = await Promise.all(probeTargets.map((ctx) => resolveInstituteFcmTokens(firestore, ctx)));
        for (const grp of probed) {
            for (const t of grp)
                tokenSet.add(t);
        }
    }
    return {
        targetType,
        deliveryChannel,
        expiringWithinDays,
        estimatedCount: matched.length,
        instituteCount: matched.length,
        tokenCount: tokenSet.size,
        matchedInstituteIds: matched.slice(0, 50).map((m) => m.instituteId),
        matchedInstituteNames: matched.slice(0, 50).map((m) => m.name),
        totalEvaluated: institutes.length,
    };
}
function collectTokens(source, tokens) {
    if (!source)
        return;
    for (const key of ['fcmToken', 'fcm_token', 'deviceToken', 'pushToken', 'token']) {
        const value = source[key];
        if (typeof value === 'string' && value.trim())
            tokens.add(value.trim());
    }
    for (const key of ['fcmTokens', 'deviceTokens', 'pushTokens', 'tokens']) {
        const value = source[key];
        if (Array.isArray(value)) {
            for (const item of value) {
                if (typeof item === 'string' && item.trim())
                    tokens.add(item.trim());
                else if (item && typeof item === 'object') {
                    const nested = item.token || item.fcmToken;
                    if (typeof nested === 'string' && nested.trim())
                        tokens.add(nested.trim());
                }
            }
        }
    }
}
async function resolveInstituteFcmTokens(firestore, ctx, options = {}) {
    const tokens = new Set();
    if (Array.isArray(ctx.preloadedTokens)) {
        for (const t of ctx.preloadedTokens) {
            if (typeof t === 'string' && t.trim())
                tokens.add(t.trim());
        }
    }
    const denormFromBatch = options.preloadedDenormMap?.get(ctx.instituteId);
    if (denormFromBatch?.length) {
        for (const t of denormFromBatch)
            tokens.add(t);
    }
    const userOwnerId = ctx.ownerUid || ctx.instituteId;
    const userFromBatch = options.preloadedUserMap?.get(userOwnerId);
    if (userFromBatch?.length) {
        for (const t of userFromBatch)
            tokens.add(t);
    }
    if (options.skipPerInstituteFallback) {
        return Array.from(tokens);
    }
    // 1. Try denormalized institute_fcm_tokens lookup first (fast path)
    const denormalizedTokens = await firestore
        .getDocument(`institutes/${ctx.instituteId}/fcm_tokens`)
        .catch(() => null);
    if (denormalizedTokens?.tokens?.length) {
        for (const token of denormalizedTokens.tokens) {
            if (typeof token === 'string' && token.trim())
                tokens.add(token.trim());
        }
        // If we have tokens from denormalized store, also fetch owner user tokens as supplement
        const ownerUid = ctx.ownerUid;
        if (ownerUid) {
            const userDoc = await firestore
                .getDocument(`users/${ownerUid}`)
                .catch(() => null);
            collectTokens(userDoc, tokens);
        }
        return Array.from(tokens);
    }
    // 2. Fallback to legacy paths (settings/fcm, settings/notifications, institute doc, user doc)
    const [settingsFcm, settingsNotifications, instDoc] = await Promise.all([
        firestore
            .getDocument(`institutes/${ctx.instituteId}/settings/fcm`)
            .catch(() => null),
        firestore
            .getDocument(`institutes/${ctx.instituteId}/settings/notifications`)
            .catch(() => null),
        firestore
            .getDocument(`institutes/${ctx.instituteId}`)
            .catch(() => null),
    ]);
    collectTokens(settingsFcm, tokens);
    collectTokens(settingsNotifications, tokens);
    collectTokens(instDoc, tokens);
    const ownerUid = ctx.ownerUid ||
        (instDoc && typeof instDoc.ownerUid === 'string' ? instDoc.ownerUid : null);
    if (ownerUid) {
        const userDoc = await firestore
            .getDocument(`users/${ownerUid}`)
            .catch(() => null);
        collectTokens(userDoc, tokens);
    }
    return Array.from(tokens);
}
/**
 * Paginated/resumable recipient resolution for large audiences.
 * Returns a cursor for resuming and hasMore flag for continuation.
 */
async function resolveMatchedInstitutesPaginated(firestore, targetType, targetInstituteIds, targetPlanIds, expiringWithinDays, options = {}) {
    const { cursor, limit = 500 } = options;
    const nowMs = Date.now();
    // For 'selected' target type, we can paginate through the provided institute IDs
    if (targetType === 'selected') {
        const startIndex = cursor ? parseInt(cursor, 10) : 0;
        const endIndex = Math.min(startIndex + limit, targetInstituteIds.length);
        const matched = [];
        for (let i = startIndex; i < endIndex; i++) {
            const instituteId = String(targetInstituteIds[i] || '').trim();
            if (!instituteId)
                continue;
            const inst = await firestore
                .getDocument(`institutes/${instituteId}`)
                .catch(() => null);
            if (!inst)
                continue;
            const sub = await resolveSubscriptionForInstitute(firestore, instituteId, inst);
            const ctx = resolveInstituteTargetContext({ ...inst, instituteId }, sub);
            if (matchesTargetContext(targetType, targetInstituteIds, targetPlanIds, ctx, expiringWithinDays, nowMs)) {
                const instTokens = new Set();
                collectTokens(inst, instTokens);
                matched.push({ ...ctx, name: String(inst.name || instituteId), preloadedTokens: Array.from(instTokens) });
            }
        }
        return {
            items: matched,
            nextCursor: endIndex < targetInstituteIds.length ? String(endIndex) : undefined,
            hasMore: endIndex < targetInstituteIds.length,
        };
    }
    // For other target types, query all institutes and filter
    const institutes = await firestore.runQuery('institutes', [], 5000).catch(() => []);
    const subscriptions = await firestore.runQuery('subscriptions', [], 5000).catch(() => []);
    const subById = new Map();
    const subByInst = new Map();
    for (const s of subscriptions) {
        const sid = String(s.id || s._id || '');
        if (sid)
            subById.set(sid, s);
        const iid = String(s.instituteId || '');
        if (iid && !subByInst.has(iid))
            subByInst.set(iid, s);
    }
    const startIndex = cursor ? parseInt(cursor, 10) : 0;
    const endIndex = Math.min(startIndex + limit, institutes.length);
    const matched = [];
    for (let i = startIndex; i < endIndex; i++) {
        const inst = institutes[i];
        const iid = String(inst.instituteId || inst._id || inst.id || '').trim();
        if (!iid)
            continue;
        const activeSubId = inst.activeSubscriptionId ? String(inst.activeSubscriptionId) : '';
        const sub = (activeSubId ? subById.get(activeSubId) : null) || subByInst.get(iid) || null;
        const ctx = resolveInstituteTargetContext(inst, sub);
        if (matchesTargetContext(targetType, targetInstituteIds, targetPlanIds, ctx, expiringWithinDays, nowMs)) {
            const instTokens = new Set();
            collectTokens(inst, instTokens);
            matched.push({ ...ctx, name: String(inst.name || iid), preloadedTokens: Array.from(instTokens) });
        }
    }
    return {
        items: matched,
        nextCursor: endIndex < institutes.length ? String(endIndex) : undefined,
        hasMore: endIndex < institutes.length,
    };
}
const PROCESSING_LOCK_TTL_MS = 5 * 60 * 1000; // 5 minutes
function tokenFingerprint(token) {
    let h1 = 0x811c9dc5;
    let h2 = 0x9e3779b9;
    for (let i = 0; i < token.length; i++) {
        const ch = token.charCodeAt(i);
        h1 ^= ch;
        h1 = Math.imul(h1, 0x01000193);
        h2 ^= ch;
        h2 = Math.imul(h2, 0x85ebca6b);
    }
    return `${(h1 >>> 0).toString(16).padStart(8, '0')}${(h2 >>> 0).toString(16).padStart(8, '0')}`;
}
function buildAnnouncementPushPayload(announcement, instituteId) {
    return {
        title: announcement.title,
        body: announcement.message,
        channelId: 'subscription_alerts',
        priority: announcement.priority === 'high' ? 'high' : 'normal',
        clickAction: 'FLUTTER_NOTIFICATION_CLICK',
        data: {
            id: announcement.id,
            type: 'announcement',
            announcementId: announcement.id,
            announcementType: announcement.type,
            priority: announcement.priority,
            targetType: announcement.targetType,
            deliveryChannel: announcement.deliveryChannel,
            startsAt: announcement.startsAt || '',
            endsAt: announcement.endsAt || '',
            instituteId: instituteId || '',
        },
    };
}
function toQueueSummary(job) {
    const done = (job.status === 'sent' ||
        job.status === 'partial' ||
        job.status === 'failed' ||
        job.status === 'skipped') &&
        job.pendingInstitutes.length === 0 &&
        job.pendingTokens.length === 0 &&
        job.retryTokens.length === 0;
    return {
        announcementId: job.announcementId,
        status: job.status,
        done,
        remainingInstitutes: job.pendingInstitutes.length,
        remainingTokens: job.pendingTokens.length,
        retryTokens: job.retryTokens.length,
        totalRecipients: job.totalRecipients,
        resolvedInstitutes: job.resolvedInstitutes,
        totalDevices: job.totalDevices,
        delivered: job.delivered,
        failed: job.failed,
        lastError: job.lastError,
    };
}
async function acquireProcessingLock(firestore, announcementId) {
    const lockKey = `announcement_push_lock/${announcementId}`;
    const now = Date.now();
    const lockDoc = await firestore.getDocument(lockKey).catch(() => null);
    if (lockDoc) {
        const expiresAt = Date.parse(lockDoc.expiresAt);
        if (Number.isFinite(expiresAt) && expiresAt > now) {
            return false;
        }
    }
    const newLock = {
        lockKey,
        acquiredAt: new Date(now).toISOString(),
        expiresAt: new Date(now + PROCESSING_LOCK_TTL_MS).toISOString(),
    };
    await firestore.setDocument(lockKey, newLock).catch(() => false);
    return true;
}
async function releaseProcessingLock(firestore, announcementId) {
    const lockKey = `announcement_push_lock/${announcementId}`;
    await firestore
        .setDocument(lockKey, { lockKey, acquiredAt: '', expiresAt: '' })
        .catch(() => undefined);
}
/**
 * Resolves all matched institutes (without truncation) and creates a persistent
 * delivery queue job in Firestore so arbitrarily large audiences can be sent safely.
 */
async function enqueueAnnouncementPush(firestore, announcement) {
    const matched = await resolveMatchedInstitutes(firestore, announcement.targetType, announcement.targetInstituteIds, announcement.targetPlanIds, announcement.expiringWithinDays);
    const now = nowIso();
    const pendingInstitutes = matched.map((m) => ({
        instituteId: m.instituteId,
        ownerUid: m.ownerUid,
        preloadedTokens: Array.isArray(m.preloadedTokens) ? m.preloadedTokens : [],
    }));
    const initialStatus = matched.length === 0 ? 'skipped' : 'queued';
    const job = {
        announcementId: announcement.id,
        status: initialStatus,
        payload: buildAnnouncementPushPayload(announcement),
        pendingInstitutes,
        pendingTokens: [],
        retryTokens: [],
        seenTokenHashes: [],
        totalRecipients: matched.length,
        resolvedInstitutes: 0,
        totalDevices: 0,
        delivered: 0,
        failed: 0,
        attempts: 0,
        maxAttempts: MAX_QUEUE_RETRY_ROUNDS,
        lastError: matched.length === 0 ? 'No institutes matched this audience.' : null,
        createdAt: now,
        updatedAt: now,
        completedAt: matched.length === 0 ? now : null,
    };
    await firestore
        .setDocument(`announcement_push_queue/${announcement.id}`, job, false)
        .catch(() => undefined);
    if (matched.length === 0) {
        await firestore
            .setDocument(`system_announcements/${announcement.id}`, {
            pushStatus: 'skipped',
            pushSentAt: null,
            pushRecipients: 0,
            pushDeviceCount: 0,
            pushDelivered: 0,
            pushFailed: 0,
            lastPushError: job.lastError,
            updatedAt: announcement.updatedAt || now,
        })
            .catch(() => undefined);
    }
    else {
        await firestore
            .setDocument(`system_announcements/${announcement.id}`, {
            pushStatus: 'queued',
            pushRecipients: matched.length,
            lastPushAttemptAt: now,
            updatedAt: announcement.updatedAt || now,
        })
            .catch(() => undefined);
    }
    return job;
}
async function getAnnouncementQueueStatus(firestore, announcementId) {
    const job = await firestore
        .getDocument(`announcement_push_queue/${announcementId}`)
        .catch(() => null);
    if (!job || !job.announcementId)
        return null;
    return toQueueSummary({
        ...job,
        pendingInstitutes: Array.isArray(job.pendingInstitutes) ? job.pendingInstitutes : [],
        pendingTokens: Array.isArray(job.pendingTokens) ? job.pendingTokens : [],
        retryTokens: Array.isArray(job.retryTokens) ? job.retryTokens : [],
        seenTokenHashes: Array.isArray(job.seenTokenHashes) ? job.seenTokenHashes : [],
    });
}
async function resolveItemTokensForQueue(firestore, item) {
    const tokens = new Set();
    let readsUsed = 0;
    for (const t of item.preloadedTokens || []) {
        if (typeof t === 'string' && t.trim())
            tokens.add(t.trim());
    }
    // Always check settings/fcm so multi-device tokens (fcmTokens) stored only in settings/fcm are included.
    readsUsed++;
    const settingsFcm = await firestore
        .getDocument(`institutes/${item.instituteId}/settings/fcm`)
        .catch(() => null);
    collectTokens(settingsFcm, tokens);
    if (tokens.size === 0) {
        readsUsed++;
        const [settingsNotif, denormDoc] = await Promise.all([
            firestore
                .getDocument(`institutes/${item.instituteId}/settings/notifications`)
                .catch(() => null),
            firestore
                .getDocument(`institutes/${item.instituteId}/fcm_tokens`)
                .catch(() => null),
        ]);
        readsUsed++;
        collectTokens(settingsNotif, tokens);
        if (Array.isArray(denormDoc?.tokens)) {
            for (const t of denormDoc.tokens) {
                if (typeof t === 'string' && t.trim())
                    tokens.add(t.trim());
            }
        }
        if (item.ownerUid) {
            readsUsed++;
            const userDoc = await firestore
                .getDocument(`users/${item.ownerUid}`)
                .catch(() => null);
            collectTokens(userDoc, tokens);
        }
    }
    else if (item.ownerUid) {
        readsUsed++;
        const userDoc = await firestore
            .getDocument(`users/${item.ownerUid}`)
            .catch(() => null);
        collectTokens(userDoc, tokens);
    }
    return { tokens: Array.from(tokens), readsUsed };
}
async function sendTokenBatchWithDetails(env, tokens, payload, deps = {}) {
    if (tokens.length === 0)
        return [];
    if (deps.send) {
        const settled = await Promise.allSettled(tokens.map(async (token) => {
            const res = await deps.send(env, { ...payload, token });
            if (typeof res === 'boolean') {
                return { token, success: res, retryable: !res };
            }
            return res;
        }));
        return settled.map((s, idx) => s.status === 'fulfilled'
            ? s.value
            : {
                token: tokens[idx],
                success: false,
                error: s.reason instanceof Error ? s.reason.message : String(s.reason),
                retryable: true,
            });
    }
    const batch = await sendFcmNotifications(env, tokens, payload);
    return batch.results;
}
/**
 * Processes one bounded queue batch for an announcement so each Cloudflare Worker
 * invocation stays safely within subrequest & CPU limits regardless of total audience size.
 */
async function processAnnouncementPushBatch(env, firestore, announcementId, deps = {}) {
    const lockAcquired = await acquireProcessingLock(firestore, announcementId);
    const rawAnn = await firestore
        .getDocument(`system_announcements/${announcementId}`)
        .catch(() => null);
    if (!rawAnn) {
        if (lockAcquired)
            await releaseProcessingLock(firestore, announcementId);
        throw new NotFoundError(`Announcement ${announcementId} not found`);
    }
    const announcement = normalizeAnnouncement({ ...rawAnn, id: rawAnn.id || announcementId });
    if (!lockAcquired) {
        const existingQueue = await getAnnouncementQueueStatus(firestore, announcementId);
        return {
            announcement: {
                ...announcement,
                pushStatus: announcement.pushStatus === 'queued' ? 'queued' : 'sending',
            },
            queue: existingQueue || {
                announcementId,
                status: 'sending',
                done: false,
                remainingInstitutes: 0,
                remainingTokens: 0,
                retryTokens: 0,
                totalRecipients: announcement.pushRecipients,
                resolvedInstitutes: 0,
                totalDevices: announcement.pushDeviceCount,
                delivered: announcement.pushDelivered,
                failed: announcement.pushFailed,
                lastError: announcement.lastPushError,
            },
        };
    }
    try {
        let job = await firestore
            .getDocument(`announcement_push_queue/${announcementId}`)
            .catch(() => null);
        if (!job || !job.announcementId) {
            job = await enqueueAnnouncementPush(firestore, announcement);
        }
        job = {
            ...job,
            payload: job.payload || buildAnnouncementPushPayload(announcement),
            pendingInstitutes: Array.isArray(job.pendingInstitutes) ? [...job.pendingInstitutes] : [],
            pendingTokens: Array.isArray(job.pendingTokens) ? [...job.pendingTokens] : [],
            retryTokens: Array.isArray(job.retryTokens) ? [...job.retryTokens] : [],
            seenTokenHashes: Array.isArray(job.seenTokenHashes) ? [...job.seenTokenHashes] : [],
        };
        const alreadyTerminal = (job.status === 'sent' ||
            job.status === 'partial' ||
            job.status === 'failed' ||
            job.status === 'skipped') &&
            job.pendingInstitutes.length === 0 &&
            job.pendingTokens.length === 0 &&
            job.retryTokens.length === 0;
        if (alreadyTerminal) {
            return { announcement, queue: toQueueSummary(job) };
        }
        const tokenBatchLimit = Math.max(1, Math.min(deps.batchSize ?? PUSH_BATCH_SIZE, PUSH_BATCH_SIZE));
        let subrequestsRemaining = deps.send ? tokenBatchLimit * 4 : MAX_SUBREQUESTS_PER_BATCH;
        const seenSet = new Set(job.seenTokenHashes);
        // 1. Resolve tokens from pending institutes up to safe subrequest budget
        while (job.pendingTokens.length < tokenBatchLimit &&
            job.pendingInstitutes.length > 0 &&
            subrequestsRemaining > 6) {
            const nextInst = job.pendingInstitutes.shift();
            const { tokens: resolved, readsUsed } = await resolveItemTokensForQueue(firestore, nextInst);
            subrequestsRemaining -= Math.max(1, readsUsed);
            job.resolvedInstitutes = (job.resolvedInstitutes || 0) + 1;
            for (const token of resolved) {
                const clean = token.trim();
                if (!clean)
                    continue;
                const fp = tokenFingerprint(clean);
                if (seenSet.has(fp))
                    continue;
                seenSet.add(fp);
                job.seenTokenHashes.push(fp);
                job.pendingTokens.push(clean);
                job.totalDevices = (job.totalDevices || 0) + 1;
            }
        }
        // 2. Dispatch FCM messages per-institute (one institute at a time) with correct instituteId in payload
        // This ensures Flutter can properly scope notifications to the right institute
        const sendAllowance = Math.max(1, Math.min(tokenBatchLimit, Math.max(1, subrequestsRemaining - 3)));
        let tokensSentThisBatch = 0;
        // First, try to resolve and send for pending institutes (one institute at a time)
        while (tokensSentThisBatch < sendAllowance &&
            job.pendingInstitutes.length > 0 &&
            subrequestsRemaining > 6) {
            const nextInst = job.pendingInstitutes.shift();
            const { tokens: resolved, readsUsed } = await resolveItemTokensForQueue(firestore, nextInst);
            subrequestsRemaining -= Math.max(1, readsUsed);
            job.resolvedInstitutes = (job.resolvedInstitutes || 0) + 1;
            if (resolved.length === 0) {
                continue; // No tokens for this institute, skip
            }
            // Filter out already-seen tokens
            const newTokens = [];
            for (const token of resolved) {
                const clean = token.trim();
                if (!clean)
                    continue;
                const fp = tokenFingerprint(clean);
                if (seenSet.has(fp))
                    continue;
                seenSet.add(fp);
                job.seenTokenHashes.push(fp);
                newTokens.push(clean);
                job.totalDevices = (job.totalDevices || 0) + 1;
            }
            if (newTokens.length === 0)
                continue;
            // Send tokens for this specific institute with its instituteId in payload
            const payloadWithInstId = buildAnnouncementPushPayload(announcement, nextInst.instituteId);
            const sendCount = Math.min(newTokens.length, sendAllowance - tokensSentThisBatch);
            const tokensToSend = newTokens.slice(0, sendCount);
            if (tokensToSend.length > 0) {
                const sendResults = await sendTokenBatchWithDetails(env, tokensToSend, payloadWithInstId, deps);
                for (const r of sendResults) {
                    if (r.success) {
                        job.delivered += 1;
                    }
                    else if (r.retryable &&
                        !r.permanentFailure &&
                        (job.attempts < (job.maxAttempts || MAX_QUEUE_RETRY_ROUNDS))) {
                        job.retryTokens.push(r.token);
                    }
                    else {
                        job.failed += 1;
                    }
                }
                tokensSentThisBatch += tokensToSend.length;
            }
            // If there are more tokens for this institute than we could send, put remainder in pendingTokens
            if (newTokens.length > sendCount) {
                job.pendingTokens.push(...newTokens.slice(sendCount));
            }
        }
        // If we still have allowance, process retry tokens
        if (tokensSentThisBatch < sendAllowance &&
            job.pendingInstitutes.length === 0 &&
            job.retryTokens.length > 0) {
            job.attempts = (job.attempts || 0) + 1;
            const retryAllowance = sendAllowance - tokensSentThisBatch;
            const tokensToSend = job.retryTokens.splice(0, retryAllowance);
            if (tokensToSend.length > 0) {
                // Retry tokens don't have a specific instituteId, use base payload
                const sendResults = await sendTokenBatchWithDetails(env, tokensToSend, job.payload, deps);
                for (const r of sendResults) {
                    if (r.success) {
                        job.delivered += 1;
                    }
                    else if (r.retryable &&
                        !r.permanentFailure &&
                        (job.attempts < (job.maxAttempts || MAX_QUEUE_RETRY_ROUNDS))) {
                        job.retryTokens.push(r.token);
                    }
                    else {
                        job.failed += 1;
                    }
                }
                tokensSentThisBatch += tokensToSend.length;
            }
        }
        // If retry attempts are exhausted and no more retries remain, count remaining retryTokens as failed
        if (job.pendingInstitutes.length === 0 &&
            job.pendingTokens.length === 0 &&
            job.retryTokens.length > 0 &&
            job.attempts >= (job.maxAttempts || MAX_QUEUE_RETRY_ROUNDS)) {
            job.failed += job.retryTokens.length;
            job.retryTokens = [];
        }
        const moreWorkRemains = job.pendingInstitutes.length > 0 ||
            job.pendingTokens.length > 0 ||
            job.retryTokens.length > 0;
        const now = nowIso();
        let pushResult;
        if (moreWorkRemains) {
            job.status = 'queued';
            job.updatedAt = now;
            pushResult = {
                pushStatus: 'queued',
                pushSentAt: job.delivered > 0 ? now : announcement.pushSentAt,
                pushRecipients: job.totalRecipients,
                pushDeviceCount: job.totalDevices,
                pushDelivered: job.delivered,
                pushFailed: job.failed,
                lastPushError: null,
            };
        }
        else {
            let finalStatus;
            let finalError = null;
            if (job.totalRecipients === 0) {
                finalStatus = 'skipped';
                finalError = 'No institutes matched this audience.';
            }
            else if (job.totalDevices === 0) {
                finalStatus = 'skipped';
                finalError = 'No FCM device tokens registered for the matched institutes.';
            }
            else if (job.delivered > 0) {
                finalStatus = job.failed > 0 ? 'partial' : 'sent';
                if (job.failed > 0) {
                    finalError = `${job.failed} of ${job.totalDevices} device push deliveries failed.`;
                }
            }
            else {
                finalStatus = 'failed';
                finalError = `${job.failed} of ${job.totalDevices} device push deliveries failed.`;
            }
            job.status = finalStatus;
            job.lastError = finalError;
            job.updatedAt = now;
            job.completedAt = now;
            pushResult = {
                pushStatus: finalStatus,
                pushSentAt: job.delivered > 0 ? now : null,
                pushRecipients: job.totalRecipients,
                pushDeviceCount: job.totalDevices,
                pushDelivered: job.delivered,
                pushFailed: job.failed,
                lastPushError: finalError,
            };
            await firestore
                .setDocument(`subscription_audit_logs/log_${Date.now()}_annpush`, {
                action: finalStatus === 'sent' || finalStatus === 'partial'
                    ? 'ANNOUNCEMENT_PUSH_SENT'
                    : 'ANNOUNCEMENT_PUSH_FAILED',
                targetId: announcement.id,
                performedBy: announcement.createdBy || 'system',
                oldValue: announcement.pushStatus,
                newValue: finalStatus,
                reason: `${announcement.title} (${job.delivered}/${job.totalDevices} devices)`,
                timestamp: now,
            })
                .catch(() => undefined);
        }
        await Promise.all([
            firestore
                .setDocument(`announcement_push_queue/${announcement.id}`, job, false)
                .catch(() => undefined),
            firestore
                .setDocument(`system_announcements/${announcement.id}`, {
                ...pushResult,
                updatedAt: announcement.updatedAt || now,
            })
                .catch(() => undefined),
        ]);
        return {
            announcement: { ...announcement, ...pushResult },
            queue: toQueueSummary(job),
        };
    }
    finally {
        await releaseProcessingLock(firestore, announcementId);
    }
}
async function dispatchAnnouncementPush(env, firestore, announcement, deps = {}) {
    await enqueueAnnouncementPush(firestore, announcement);
    const { announcement: updated } = await processAnnouncementPushBatch(env, firestore, announcement.id, deps);
    return updated;
}
function isDue(startsAt, nowMs = Date.now()) {
    if (!startsAt)
        return true;
    const parsed = Date.parse(startsAt);
    return !Number.isFinite(parsed) || parsed <= nowMs;
}
async function saveAnnouncement(firestore, input, adminUid, env, deps = {}) {
    const rawTitle = typeof input.title === 'string' ? sanitizeText(input.title) : '';
    const rawMessage = typeof input.message === 'string' ? sanitizeText(input.message) : '';
    if (!rawTitle || rawTitle.length > 140) {
        throw new AppError('Announcement title is required (1–140 chars)', 400, 'INVALID_INPUT');
    }
    if (!rawMessage || rawMessage.length > 1000) {
        throw new AppError('Announcement message is required (1–1000 chars)', 400, 'INVALID_INPUT');
    }
    const type = (typeof input.type === 'string' ? input.type.trim() : 'announcement');
    if (!VALID_TYPES.has(type)) {
        throw new AppError('Invalid announcement type', 400, 'INVALID_INPUT');
    }
    const rawPriority = typeof input.priority === 'string' && VALID_PRIORITIES.has(input.priority.trim())
        ? input.priority.trim()
        : input.severity === 'critical'
            ? 'high'
            : 'normal';
    const priority = rawPriority;
    if (!VALID_PRIORITIES.has(priority)) {
        throw new AppError('Invalid announcement priority', 400, 'INVALID_INPUT');
    }
    let status = (typeof input.status === 'string' ? input.status.trim() : 'draft');
    if (!VALID_STATUSES.has(status)) {
        throw new AppError('Invalid announcement status', 400, 'INVALID_INPUT');
    }
    const rawTargetType = typeof input.targetType === 'string' ? input.targetType.trim() : 'all';
    if (!VALID_TARGET_TYPES.has(rawTargetType)) {
        throw new AppError('Invalid targetType', 400, 'INVALID_TARGET');
    }
    const targetType = rawTargetType;
    const targetInstituteIds = Array.isArray(input.targetInstituteIds)
        ? Array.from(new Set(input.targetInstituteIds.map((x) => String(x).trim()).filter(Boolean)))
        : [];
    const targetPlanIds = Array.isArray(input.targetPlanIds) && input.targetPlanIds.length > 0
        ? Array.from(new Set(input.targetPlanIds.map((x) => String(x).trim()).filter(Boolean)))
        : typeof input.targetPlanId === 'string' && input.targetPlanId.trim()
            ? [input.targetPlanId.trim()]
            : [];
    if (targetType === 'selected' && targetInstituteIds.length === 0) {
        throw new AppError('Select at least one target institute when targetType is selected', 400, 'INVALID_TARGET');
    }
    if (targetType === 'plan' && targetPlanIds.length === 0) {
        throw new AppError('Select at least one plan ID when targetType is plan', 400, 'INVALID_TARGET');
    }
    const startsAt = typeof input.startsAt === 'string' && input.startsAt.trim()
        ? new Date(input.startsAt.trim()).toISOString()
        : null;
    const endsAt = typeof input.endsAt === 'string' && input.endsAt.trim()
        ? new Date(input.endsAt.trim()).toISOString()
        : null;
    if (startsAt && endsAt && Date.parse(endsAt) <= Date.parse(startsAt)) {
        throw new AppError('endsAt must be after startsAt', 400, 'INVALID_DATE_RANGE');
    }
    if (status === 'scheduled' && !startsAt) {
        throw new AppError('startsAt is required for scheduled announcements', 400, 'INVALID_DATE_RANGE');
    }
    const id = typeof input.id === 'string' && input.id.trim().length > 0
        ? input.id.trim()
        : `ann_${Date.now()}`;
    const existing = await firestore.getDocument(`system_announcements/${id}`).catch(() => null);
    if (typeof input.id === 'string' && input.id.trim().length > 0 && !existing) {
        throw new NotFoundError(`Announcement ${id} not found`);
    }
    const isActive = input.isActive !== false;
    const dismissible = input.dismissible !== false;
    const deliveryChannel = normalizeDeliveryChannel(input.deliveryChannel, existing?.deliveryChannel || 'in_app');
    const expiringWithinDays = normalizeExpiringWithinDays(input.expiringWithinDays, existing?.expiringWithinDays || DEFAULT_EXPIRING_WITHIN_DAYS);
    const resendPush = input.resendPush === true;
    const now = nowIso();
    const nowMs = Date.parse(now);
    // A scheduled announcement whose window has already opened is published now.
    if (status === 'scheduled' && isDue(startsAt, nowMs)) {
        status = 'published';
    }
    const pushRequested = includesPush(deliveryChannel);
    const publishable = status === 'published' && isActive;
    const pushable = (status === 'published' || status === 'scheduled') && isActive;
    const pushDue = publishable && isDue(startsAt, nowMs);
    let pushStatus = existing?.pushStatus || 'not_requested';
    let pushSentAt = existing?.pushSentAt || null;
    let pushRecipients = existing?.pushRecipients || 0;
    let pushDeviceCount = existing?.pushDeviceCount || 0;
    let pushDelivered = existing?.pushDelivered || 0;
    let pushFailed = existing?.pushFailed || 0;
    let lastPushError = existing?.lastPushError || null;
    if (resendPush) {
        pushStatus = 'pending';
        pushSentAt = null;
        pushRecipients = 0;
        pushDeviceCount = 0;
        pushDelivered = 0;
        pushFailed = 0;
        lastPushError = null;
    }
    else if (!pushRequested || !pushable) {
        pushStatus = 'not_requested';
        pushSentAt = null;
        pushRecipients = 0;
        pushDeviceCount = 0;
        pushDelivered = 0;
        pushFailed = 0;
        lastPushError = null;
    }
    else if (pushDue) {
        if (existing?.pushStatus !== 'sent' && existing?.pushStatus !== 'partial') {
            pushStatus = 'pending';
        }
    }
    else {
        pushStatus = 'pending';
    }
    const record = {
        id,
        title: rawTitle,
        message: rawMessage,
        type,
        priority,
        targetType,
        targetInstituteIds,
        targetPlanIds,
        status,
        isActive,
        dismissible,
        startsAt,
        endsAt,
        deliveryChannel,
        expiringWithinDays,
        createdBy: existing?.createdBy || adminUid,
        createdAt: existing?.createdAt || now,
        updatedAt: now,
        publishedAt: status === 'published'
            ? existing?.publishedAt || now
            : existing?.publishedAt || null,
        pushStatus,
        pushSentAt,
        pushRecipients,
        pushDeviceCount,
        pushDelivered,
        pushFailed,
        lastPushError,
    };
    await firestore.setDocument(`system_announcements/${id}`, record);
    await firestore.setDocument(`subscription_audit_logs/log_${Date.now()}_ann`, {
        action: status === 'published'
            ? 'ANNOUNCEMENT_PUBLISHED'
            : status === 'cancelled'
                ? 'ANNOUNCEMENT_CANCELLED'
                : existing
                    ? 'ANNOUNCEMENT_UPDATED'
                    : 'ANNOUNCEMENT_SAVED',
        targetId: id,
        performedBy: adminUid,
        oldValue: existing?.status || 'none',
        newValue: status,
        reason: rawTitle,
        timestamp: now,
    });
    if (env && pushRequested && pushDue && record.pushStatus === 'pending') {
        try {
            return await dispatchAnnouncementPush(env, firestore, record, deps);
        }
        catch (err) {
            const message = err instanceof Error ? err.message : String(err);
            const failure = {
                pushStatus: 'failed',
                lastPushError: message,
            };
            await firestore
                .setDocument(`system_announcements/${id}`, failure)
                .catch(() => undefined);
            return { ...record, ...failure };
        }
    }
    return record;
}
/**
 * Cron-safe processor for scheduled announcements. Publishes announcements
 * whose start window has opened and sends any pending FCM push delivery once.
 * Idempotent: uses pushStatus and processing locks to avoid duplicate work.
 */
async function processDueAnnouncements(env, firestore, deps = {}) {
    const announcements = await listAnnouncements(firestore, 1000);
    const nowMs = Date.now();
    let processed = 0;
    let published = 0;
    let pushed = 0;
    let failed = 0;
    let expired = 0;
    for (const ann of announcements) {
        processed++;
        if (ann.status === 'draft' || ann.status === 'cancelled' || ann.status === 'expired')
            continue;
        // Handle expiration
        if (ann.endsAt && Number.isFinite(Date.parse(ann.endsAt)) && Date.parse(ann.endsAt) <= nowMs) {
            await firestore
                .setDocument(`system_announcements/${ann.id}`, {
                status: 'expired',
                updatedAt: nowIso(),
            })
                .catch(() => undefined);
            expired++;
            continue;
        }
        // Not yet due
        if (!isDue(ann.startsAt, nowMs))
            continue;
        let current = ann;
        // Publish scheduled announcements whose window has opened
        if (current.status === 'scheduled') {
            current = {
                ...current,
                status: 'published',
                publishedAt: current.publishedAt || nowIso(),
                updatedAt: nowIso(),
            };
            await firestore
                .setDocument(`system_announcements/${current.id}`, {
                status: 'published',
                publishedAt: current.publishedAt,
                updatedAt: current.updatedAt,
            })
                .catch(() => undefined);
            published++;
        }
        // Idempotent push processing:
        // Only process if push is requested, announcement is active/publishable,
        // and pushStatus indicates work is needed (pending/sending).
        // The dispatchAnnouncementPush function uses a processing lock to prevent
        // concurrent duplicate execution.
        const shouldPush = current.isActive &&
            includesPush(current.deliveryChannel) &&
            (current.pushStatus === 'pending' ||
                current.pushStatus === 'queued' ||
                current.pushStatus === 'sending');
        if (shouldPush) {
            try {
                let result;
                if (current.pushStatus === 'queued' || current.pushStatus === 'sending') {
                    const batchRes = await processAnnouncementPushBatch(env, firestore, current.id, deps);
                    result = batchRes.announcement;
                }
                else {
                    result = await dispatchAnnouncementPush(env, firestore, current, deps);
                }
                if (result.pushStatus === 'sent' || result.pushStatus === 'partial')
                    pushed++;
                else if (result.pushStatus === 'failed')
                    failed++;
            }
            catch (err) {
                console.error('Announcement push processing failed:', err);
                failed++;
            }
        }
    }
    return { processed, published, pushed, failed, expired };
}
async function deleteAnnouncement(firestore, id, adminUid) {
    const existing = await firestore
        .getDocument(`system_announcements/${id}`)
        .catch(() => null);
    if (!existing) {
        throw new NotFoundError(`Announcement ${id} not found`);
    }
    const now = nowIso();
    if (typeof firestore.commitBatchWrites === 'function') {
        await firestore.commitBatchWrites([
            { delete: `system_announcements/${id}` },
            {
                update: {
                    name: `subscription_audit_logs/log_${Date.now()}_anndel`,
                    fields: {
                        action: 'ANNOUNCEMENT_DELETED',
                        targetId: id,
                        performedBy: adminUid,
                        oldValue: existing.status,
                        newValue: 'deleted',
                        reason: existing.title,
                        timestamp: now,
                    },
                },
            },
        ]);
    }
    else {
        await firestore.setDocument(`system_announcements/${id}`, {
            ...existing,
            status: 'cancelled',
            isActive: false,
            updatedAt: now,
        });
        await firestore.setDocument(`subscription_audit_logs/log_${Date.now()}_anndel`, {
            action: 'ANNOUNCEMENT_DELETED',
            targetId: id,
            performedBy: adminUid,
            oldValue: existing.status,
            newValue: 'deleted',
            reason: existing.title,
            timestamp: now,
        });
    }
    return { deleted: true, id };
}

// === src/subscription/license-signer.ts ===
const ED25519_PKCS8_PREFIX = new Uint8Array([
    0x30, 0x2e, 0x02, 0x01, 0x00, 0x30, 0x05, 0x06,
    0x03, 0x2b, 0x65, 0x70, 0x04, 0x22, 0x04, 0x20,
]);
const ED25519_SPKI_PREFIX = new Uint8Array([
    0x30, 0x2a, 0x30, 0x05, 0x06, 0x03, 0x2b, 0x65,
    0x70, 0x03, 0x21, 0x00,
]);
function toBase64Url(bytes) {
    let binary = '';
    for (let i = 0; i < bytes.length; i++) {
        binary += String.fromCharCode(bytes[i]);
    }
    return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function fromBase64Url(b64u) {
    const cleaned = b64u.trim().replace(/^["']+|["']+$/g, '').replace(/\s+/g, '');
    const normalized = cleaned.replace(/-/g, '+').replace(/_/g, '/').replace(/=+$/, '');
    const padLen = (4 - (normalized.length % 4)) % 4;
    const padded = normalized + '='.repeat(padLen);
    const binary = atob(padded);
    const out = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
        out[i] = binary.charCodeAt(i);
    }
    return out;
}
function decodePemOrBase64(raw) {
    const cleaned = raw
        .trim()
        .replace(/^["']+|["']+$/g, '')
        .replace(/-----BEGIN [^-]+-----/g, '')
        .replace(/-----END [^-]+-----/g, '')
        .replace(/\\n/g, '')
        .replace(/[^A-Za-z0-9+/_-]/g, '');
    return fromBase64Url(cleaned.replace(/\+/g, '-').replace(/\//g, '_'));
}
function resolveSigningSeedSource(env) {
    // Only used in test/dev environments where LICENSE_SIGNING_PRIVATE_KEY is not configured.
    // In production, LICENSE_SIGNING_PRIVATE_KEY is REQUIRED and this function is never called.
    const secret = env?.LICENSE_SIGNING_SECRET?.trim() ||
        env?.ADMIN_API_KEY?.trim() ||
        env?.FIREBASE_PRIVATE_KEY?.slice(0, 64)?.trim();
    if (secret && secret.length >= 12) {
        return secret;
    }
    return `ryubreed-license-signing-${env?.FIREBASE_PROJECT_ID || 'local'}`;
}
async function resolveEd25519SigningKey(env) {
    const configuredKeyId = env?.LICENSE_SIGNING_KEY_ID?.trim() || 'ed25519-v1';
    const configuredPriv = env?.LICENSE_SIGNING_PRIVATE_KEY?.trim();
    const isProduction = env?.ENVIRONMENT === 'production';
    if (configuredPriv) {
        const rawBytes = decodePemOrBase64(configuredPriv);
        const pkcs8Bytes = rawBytes.length === 32
            ? (() => {
                const buf = new Uint8Array(48);
                buf.set(ED25519_PKCS8_PREFIX, 0);
                buf.set(rawBytes, 16);
                return buf;
            })()
            : rawBytes;
        const privateKey = await crypto.subtle.importKey('pkcs8', pkcs8Bytes, 'Ed25519', false, // extractable: false for production keys
        ['sign']);
        return { privateKey, keyId: configuredKeyId };
    }
    const isTestOrDevEnv = !env ||
        env.ENVIRONMENT === 'test' ||
        env.ENVIRONMENT === 'development' ||
        env.FIREBASE_PROJECT_ID === 'test-project-id';
    if (!isTestOrDevEnv) {
        throw new Error('SECURITY_CONFIG_ERROR: LICENSE_SIGNING_PRIVATE_KEY is required in production. Set LICENSE_SIGNING_PRIVATE_KEY (Ed25519 PKCS#8) in environment secrets.');
    }
    // Deterministic Ed25519 key derivation strictly for local/test environments
    const seedHash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(resolveSigningSeedSource(env)));
    const pkcs8 = new Uint8Array(48);
    pkcs8.set(ED25519_PKCS8_PREFIX, 0);
    pkcs8.set(new Uint8Array(seedHash), 16);
    const privateKey = await crypto.subtle.importKey('pkcs8', pkcs8, 'Ed25519', true, // extractable: true ONLY for test/dev derived keys
    ['sign']);
    // Derive corresponding 32-byte raw public key via JWK export (available on extractable keys)
    let publicKeyB64;
    try {
        const jwk = (await crypto.subtle.exportKey('jwk', privateKey));
        if (jwk.x) {
            publicKeyB64 = jwk.x;
        }
    }
    catch {
        // Some runtimes may not support JWK export; omit optional publicKeyB64
    }
    return { privateKey, publicKeyB64, keyId: 'ed25519-dev-v1' };
}
async function signLicensePayload(payload, env) {
    const json = JSON.stringify(payload);
    const encoder = new TextEncoder();
    const payloadB64 = toBase64Url(encoder.encode(json));
    const { privateKey, publicKeyB64, keyId } = await resolveEd25519SigningKey(env);
    const sigBuffer = await crypto.subtle.sign('Ed25519', privateKey, encoder.encode(payloadB64));
    return {
        payloadB64,
        sigAlg: 'Ed25519',
        signature: toBase64Url(new Uint8Array(sigBuffer)),
        keyId,
        issuedAt: new Date().toISOString(),
        ...(publicKeyB64 ? { publicKeyB64 } : {}),
    };
}
async function verifySignedLicenseEnvelope(envelope, env, explicitPublicKeyB64) {
    if (!envelope || !envelope.payloadB64 || !envelope.signature) {
        return null;
    }
    let pubB64 = explicitPublicKeyB64 || envelope.publicKeyB64;
    if (!pubB64) {
        const { publicKeyB64 } = await resolveEd25519SigningKey(env);
        pubB64 = publicKeyB64;
    }
    if (!pubB64) {
        return null;
    }
    try {
        const rawPub = fromBase64Url(pubB64);
        if (rawPub.length !== 32)
            return null;
        const spki = new Uint8Array(44);
        spki.set(ED25519_SPKI_PREFIX, 0);
        spki.set(rawPub, 12);
        const publicKey = await crypto.subtle.importKey('spki', spki, 'Ed25519', false, ['verify']);
        const sigBytes = fromBase64Url(envelope.signature);
        const ok = await crypto.subtle.verify('Ed25519', publicKey, sigBytes, new TextEncoder().encode(envelope.payloadB64));
        if (!ok)
            return null;
        const raw = new TextDecoder().decode(fromBase64Url(envelope.payloadB64));
        return JSON.parse(raw);
    }
    catch {
        return null;
    }
}

// === src/subscription/subscription-service.ts ===
class SubscriptionService {
    firestore;
    env;
    constructor(firestore, env) {
        this.firestore = firestore;
        this.env = env;
    }
    async getSubscriptionStatus(instituteId, appVersion) {
        // Parallelize independent Firestore reads for performance
        const [institute, trialDoc, activeSubDoc, currentLicenseDoc,] = await Promise.all([
            this.firestore.getDocument(`institutes/${instituteId}`),
            this.firestore.getDocument(`subscription_trials/${instituteId}`).catch(() => null),
            (async () => {
                const inst = await this.firestore.getDocument(`institutes/${instituteId}`).catch(() => null);
                if (!inst?.activeSubscriptionId)
                    return null;
                return this.firestore.getDocument(`subscriptions/${inst.activeSubscriptionId}`).catch(() => null);
            })(),
            this.firestore.getDocument(`institutes/${instituteId}/license/current`).catch(() => null),
        ]);
        if (!institute) {
            throw new NotFoundError(`Institute with ID ${instituteId} not found`);
        }
        let trialUsed = institute.trialUsed === true;
        let status = (institute.subscriptionStatus || (trialUsed ? 'expired' : 'unsubscribed'));
        let planId = institute.planTier || '';
        let startAt = null;
        let endAt = null;
        let licenseKey = institute.licenseKey || null;
        let storedPlanSnapshot = null;
        let revokedReason = null;
        let cancellationReason = null;
        let revokedAt = null;
        let cancelledAt = null;
        // Also inspect trial ledger / email claim if available to prevent repeat trial bypass
        if (!trialUsed && trialDoc) {
            trialUsed = true;
        }
        // Check active subscription record
        if (activeSubDoc) {
            planId = activeSubDoc.planId || planId;
            status = activeSubDoc.status || status;
            startAt = activeSubDoc.startAt || null;
            endAt = activeSubDoc.endAt || null;
            licenseKey = activeSubDoc.licenseKey || licenseKey;
            revokedReason = typeof activeSubDoc.revokedReason === 'string' ? activeSubDoc.revokedReason : null;
            cancellationReason = typeof activeSubDoc.cancellationReason === 'string' ? activeSubDoc.cancellationReason : null;
            revokedAt = typeof activeSubDoc.revokedAt === 'string' ? activeSubDoc.revokedAt : null;
            cancelledAt = typeof activeSubDoc.cancelledAt === 'string' ? activeSubDoc.cancelledAt : null;
            if (activeSubDoc.planSnapshot && typeof activeSubDoc.planSnapshot === 'object') {
                storedPlanSnapshot = normalizePlanDef(activeSubDoc.planSnapshot);
            }
        }
        // Fallback: if activeSubscriptionId is missing or non-active (not revoked), check subscriptions collection
        if ((!endAt || (status !== 'active' && status !== 'revoked')) &&
            status !== 'revoked' &&
            typeof this.firestore.runQuery === 'function') {
            const instSubs = await this.firestore
                .runQuery('subscriptions', [{ field: 'instituteId', op: 'EQUAL', value: instituteId }], 20)
                .catch(() => []);
            const activeSub = instSubs
                .filter((s) => String(s.status || '').toLowerCase() === 'active' && s.endAt && !isPast(new Date(String(s.endAt))))
                .sort((a, b) => String(b.endAt || '').localeCompare(String(a.endAt || '')))[0];
            if (activeSub) {
                planId = String(activeSub.planId || planId || '');
                status = 'active';
                startAt = activeSub.startAt ? String(activeSub.startAt) : startAt;
                endAt = activeSub.endAt ? String(activeSub.endAt) : endAt;
                licenseKey = activeSub.licenseKey ? String(activeSub.licenseKey) : licenseKey;
                if (activeSub.planSnapshot && typeof activeSub.planSnapshot === 'object') {
                    storedPlanSnapshot = normalizePlanDef(activeSub.planSnapshot);
                }
            }
        }
        // Fallback: Check current license doc if sub doc did not supply valid dates/plan
        if (!endAt || !planId) {
            if (currentLicenseDoc) {
                planId = currentLicenseDoc.planId || planId;
                if (currentLicenseDoc.status && status !== 'revoked') {
                    status = currentLicenseDoc.status;
                }
                startAt = startAt || currentLicenseDoc.activatedAt || null;
                endAt = endAt || currentLicenseDoc.validUntil || null;
                licenseKey = licenseKey || currentLicenseDoc.licenseKey || null;
            }
        }
        if (!endAt && status === 'trial') {
            startAt = institute.trialStartedAt || null;
            endAt = institute.trialEndsAt || null;
            if (!planId) {
                if (trialDoc?.planId)
                    planId = trialDoc.planId;
                if (trialDoc?.planSnapshot) {
                    storedPlanSnapshot = normalizePlanDef(trialDoc.planSnapshot);
                }
            }
        }
        // Authoritative server-side expiration validation
        let remaining = 0;
        let isValid = false;
        if (endAt) {
            const expiryDate = new Date(endAt);
            remaining = remainingDays(expiryDate);
            if (isPast(expiryDate)) {
                if (status === 'trial' || status === 'active') {
                    status = 'expired';
                    await this.firestore.setDocument(`institutes/${instituteId}`, {
                        subscriptionStatus: 'expired',
                        updatedAt: nowIso(),
                    });
                    await this.firestore.setDocument(`institutes/${instituteId}/license/current`, {
                        status: 'expired',
                        updatedAt: nowIso(),
                    });
                    if (institute.activeSubscriptionId) {
                        await this.firestore.setDocument(`subscriptions/${institute.activeSubscriptionId}`, {
                            status: 'expired',
                            updatedAt: nowIso(),
                        });
                    }
                }
                isValid = false;
                remaining = 0;
            }
            else if (status === 'trial' || status === 'active') {
                isValid = true;
            }
        }
        else {
            if (status !== 'revoked' && status !== 'unsubscribed') {
                status = trialUsed ? 'expired' : 'unsubscribed';
            }
            isValid = false;
            remaining = 0;
        }
        if (status === 'revoked' || status === 'cancelled' || status === 'expired' || status === 'unsubscribed') {
            isValid = false;
            remaining = 0;
        }
        const accountStatus = (institute.accountStatus || 'active').toLowerCase();
        if (accountStatus === 'suspended' || accountStatus === 'archived') {
            status = 'revoked';
            isValid = false;
            remaining = 0;
        }
        const catalog = await resolvePlanCatalogDoc(this.firestore);
        const catalogPlan = findPlanById(catalog.plans, planId, {
            allowInactiveOrArchived: true,
            fallbackFirst: false,
        });
        // Preserve purchased plan pricing/quotas/feature terms when an active subscription
        // has a stored snapshot, while resolving screenPermissions from the live catalog plan
        // so admin plan screen restrictions take effect for all subscribers on that plan.
        const livePlan = (storedPlanSnapshot && storedPlanSnapshot.id.toLowerCase() === planId.toLowerCase()
            ? storedPlanSnapshot
            : null) ||
            catalogPlan ||
            storedPlanSnapshot;
        const nowDate = new Date();
        const y = nowDate.getUTCFullYear();
        const m = String(nowDate.getUTCMonth() + 1).padStart(2, '0');
        const d = String(nowDate.getUTCDate()).padStart(2, '0');
        const verifiedCalendarDay = `${y}-${m}-${d}`;
        const nextMidnight = new Date(Date.UTC(y, nowDate.getUTCMonth(), nowDate.getUTCDate() + 1, 0, 0, 0, 0));
        const nextVerificationAt = nextMidnight.toISOString();
        const resolvedQuotas = isValid && livePlan
            ? {
                ...livePlan.quotas,
                // Unlimited backup/restore for valid subscriptions with Cloud Sync entitlement
                dailyBackupRestoreLimit: livePlan.featurePermissions.cloudSync === 'full' ? -1 : livePlan.quotas.dailyBackupRestoreLimit,
            }
            : { ...RESTRICTED_ENTITLEMENTS.quotas };
        const activeScreenSource = catalogPlan || livePlan;
        const baseScreens = isValid && activeScreenSource
            ? { ...activeScreenSource.screenPermissions }
            : { ...RESTRICTED_ENTITLEMENTS.screenPermissions };
        const baseFeatures = isValid && livePlan
            ? { ...livePlan.featurePermissions }
            : { ...RESTRICTED_ENTITLEMENTS.featurePermissions };
        const featureRegistry = await resolveFeatureRegistry(this.firestore);
        const { effectiveEntitlements, effectiveScreens: resolvedScreens, effectiveFeatures: resolvedFeatures, } = resolveEffectiveEntitlements({
            registry: featureRegistry,
            screenPermissions: baseScreens,
            featurePermissions: baseFeatures,
            quotas: resolvedQuotas,
            instituteRestrictions: institute.restrictedFeatures || null,
            appVersion: appVersion || null,
            isSubscriptionValid: isValid,
        });
        // Read-only daily backup/restore quota summary (NEVER increments or consumes a slot!)
        const backupLimit = isValid && resolvedFeatures.cloudSync === 'full' ? resolvedQuotas.dailyBackupRestoreLimit : 0;
        const backupUsed = institute.backupOpsDate === verifiedCalendarDay
            ? Math.max(0, Number(institute.backupOpsCount || 0))
            : 0;
        const dailyBackupOps = {
            dateKey: verifiedCalendarDay,
            used: backupUsed,
            limit: backupLimit,
            remaining: Math.max(0, backupLimit - backupUsed),
            resetAt: nextVerificationAt,
        };
        const effectivePlanId = isValid && livePlan ? livePlan.id : (livePlan?.id || '');
        const effectivePlanVersion = livePlan?.version ?? 1;
        const entitlementVersion = `${catalog.plansVersion}.${effectivePlanVersion}`;
        const planName = isValid && livePlan
            ? (status === 'trial' ? `7-Day Free Trial (${livePlan.name})` : livePlan.name)
            : (status === 'revoked'
                ? 'Subscription Revoked'
                : (status === 'expired' ? 'Subscription Expired' : 'No Active Plan'));
        const price = livePlan?.price ?? 0;
        const annualPrice = livePlan?.annualPrice ?? 0;
        const currency = livePlan?.currency ?? 'INR';
        const currencySymbol = livePlan?.currencySymbol ?? '₹';
        const durationDays = livePlan?.durationDays ?? 30;
        const features = isValid && livePlan ? livePlan.features : [];
        const serverTimestamp = Date.now();
        const verifiedAt = nowDate.toISOString();
        const canonicalPayload = {
            instituteId,
            planId: effectivePlanId,
            planVersion: effectivePlanVersion,
            entitlementVersion,
            planName,
            status,
            accountStatus,
            revokedReason,
            cancellationReason,
            revokedAt,
            cancelledAt,
            isTrial: status === 'trial',
            isValid,
            startAt,
            endAt,
            validUntil: endAt,
            licenseKey,
            quotas: resolvedQuotas,
            screenPermissions: resolvedScreens,
            featurePermissions: resolvedFeatures,
            effectiveEntitlements,
            serverTimestamp,
            verifiedAt,
            verifiedCalendarDay,
        };
        const signedLicense = await signLicensePayload(canonicalPayload, this.env);
        return {
            instituteId,
            instituteName: institute.name || 'RyuBreed Institute',
            planId: effectivePlanId,
            planVersion: effectivePlanVersion,
            entitlementVersion,
            planName,
            description: livePlan?.description || '',
            price,
            annualPrice,
            planPriceINR: price,
            annualPriceINR: annualPrice,
            currency,
            currencySymbol,
            durationDays,
            status,
            accountStatus,
            revokedReason,
            cancellationReason,
            revokedAt,
            cancelledAt,
            isTrial: status === 'trial',
            isValid,
            startAt,
            endAt,
            validUntil: endAt,
            remainingDays: remaining,
            trialEligible: !trialUsed && status !== 'active',
            trialUsed,
            licenseKey,
            quotas: resolvedQuotas,
            screenPermissions: resolvedScreens,
            featurePermissions: resolvedFeatures,
            effectiveEntitlements,
            features,
            serverTimestamp,
            verifiedAt,
            verifiedCalendarDay,
            nextVerificationAt,
            dailyBackupOps,
            signedLicense,
        };
    }
}

// === src/subscription/trial-service.ts ===
async function sha256Hex(input) {
    const bytes = new TextEncoder().encode(input);
    const digest = await crypto.subtle.digest('SHA-256', bytes);
    return Array.from(new Uint8Array(digest))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
}
class TrialService {
    firestore;
    constructor(firestore) {
        this.firestore = firestore;
    }
    async startAutomaticTrial(instituteId, userUid, userEmail) {
        const institute = await this.firestore.getDocument(`institutes/${instituteId}`);
        if (!institute) {
            throw new NotFoundError(`Institute ${instituteId} not found`);
        }
        // Authorization: User must be institute owner or matching UID
        const ownerUid = institute.ownerUid || institute.id;
        if (ownerUid && ownerUid !== userUid && instituteId !== userUid) {
            throw new ForbiddenError('You are not authorized to activate a trial for this institute');
        }
        if (institute.subscriptionStatus === 'active') {
            throw new ConflictError('Institute already has an active paid subscription');
        }
        if (institute.subscriptionStatus === 'revoked') {
            throw new ForbiddenError('Subscription access has been revoked for this institute');
        }
        // Resolve normalized email claim to prevent repeat trials via account deletion/re-registration
        const rawEmail = (userEmail || institute.email || '').trim().toLowerCase();
        const emailHash = rawEmail ? await sha256Hex(rawEmail) : null;
        if (emailHash) {
            const existingEmailClaim = await this.firestore
                .getDocument(`trial_claims_email/${emailHash}`)
                .catch(() => null);
            if (existingEmailClaim && existingEmailClaim.instituteId !== instituteId) {
                await this.firestore.setDocument(`institutes/${instituteId}`, {
                    trialUsed: true,
                    updatedAt: nowIso(),
                });
                throw new ConflictError('Trial has already been consumed for this email address');
            }
        }
        // Fast check: if institute record already marks trialUsed
        if (institute.trialUsed === true) {
            if (institute.trialEndsAt && new Date(institute.trialEndsAt).getTime() > Date.now()) {
                return {
                    success: true,
                    instituteId,
                    planId: institute.planTier || '',
                    trialEndsAt: institute.trialEndsAt,
                    durationDays: DEFAULT_TRIAL_DAYS,
                    licenseKey: institute.licenseKey || `LIC-TRIAL-${instituteId.substring(0, 8).toUpperCase()}`,
                    status: 'trial',
                    isExisting: true,
                };
            }
            throw new ConflictError('Trial has already been consumed for this institute');
        }
        // Check deterministic trial document
        const existingTrialDoc = await this.firestore.getDocument(`subscription_trials/${instituteId}`);
        if (existingTrialDoc) {
            if (existingTrialDoc.endAt && new Date(existingTrialDoc.endAt).getTime() > Date.now()) {
                return {
                    success: true,
                    instituteId,
                    planId: existingTrialDoc.planId || institute.planTier || '',
                    trialEndsAt: existingTrialDoc.endAt,
                    durationDays: DEFAULT_TRIAL_DAYS,
                    licenseKey: existingTrialDoc.licenseKey || institute.licenseKey || `LIC-TRIAL-${instituteId.substring(0, 8).toUpperCase()}`,
                    status: 'trial',
                    isExisting: true,
                };
            }
            throw new ConflictError('Trial has already been consumed for this institute');
        }
        // Resolve dynamic trial plan from database catalog (no hardcoded plan ID)
        const trialPlan = await resolveTrialPlan(this.firestore);
        const startAt = nowUtc();
        const endAt = addDays(startAt, DEFAULT_TRIAL_DAYS);
        const licenseKey = `LIC-TRIAL-${instituteId.substring(0, 8).toUpperCase()}-${Date.now().toString().slice(-4)}`;
        const writes = [
            {
                currentDocument: { exists: false },
                update: {
                    name: `subscription_trials/${instituteId}`,
                    fields: {
                        trialId: `trial_${instituteId}`,
                        instituteId,
                        planId: trialPlan.id,
                        planVersion: trialPlan.version,
                        planSnapshot: trialPlan,
                        durationDays: DEFAULT_TRIAL_DAYS,
                        startAt: startAt.toISOString(),
                        endAt: endAt.toISOString(),
                        licenseKey,
                        grantedBy: 'system_automatic',
                        reason: 'Initial 7-day institute registration trial',
                        createdAt: nowIso(),
                    },
                },
            },
            {
                update: {
                    name: `institutes/${instituteId}`,
                    fields: {
                        trialUsed: true,
                        trialStartedAt: startAt.toISOString(),
                        trialEndsAt: endAt.toISOString(),
                        subscriptionStatus: 'trial',
                        planTier: trialPlan.id,
                        licenseKey,
                        updatedAt: nowIso(),
                    },
                    updateMask: [
                        'trialUsed',
                        'trialStartedAt',
                        'trialEndsAt',
                        'subscriptionStatus',
                        'planTier',
                        'licenseKey',
                        'updatedAt',
                    ],
                },
            },
            {
                update: {
                    name: `institutes/${instituteId}/license/current`,
                    fields: {
                        licenseKey,
                        planId: trialPlan.id,
                        planVersion: trialPlan.version,
                        status: 'trial',
                        isTrial: true,
                        activatedAt: startAt.toISOString(),
                        validUntil: endAt.toISOString(),
                        updatedAt: nowIso(),
                    },
                    updateMask: [
                        'licenseKey',
                        'planId',
                        'planVersion',
                        'status',
                        'isTrial',
                        'activatedAt',
                        'validUntil',
                        'updatedAt',
                    ],
                },
            },
            {
                update: {
                    name: `subscription_audit_logs/log_${Date.now()}`,
                    fields: {
                        action: 'TRIAL_STARTED_AUTOMATIC',
                        instituteId,
                        performedBy: userUid,
                        oldValue: institute.subscriptionStatus || 'none',
                        newValue: `trial_${trialPlan.id}`,
                        reason: '7-day automated trial activation',
                        timestamp: nowIso(),
                    },
                },
            },
        ];
        if (emailHash) {
            writes.push({
                currentDocument: { exists: false },
                update: {
                    name: `trial_claims_email/${emailHash}`,
                    fields: {
                        instituteId,
                        emailHash,
                        claimedAt: nowIso(),
                    },
                },
            });
        }
        try {
            await this.firestore.commitBatchWrites(writes);
        }
        catch (err) {
            const errMsg = err instanceof Error ? err.message : String(err);
            if (errMsg.includes('already exists') ||
                errMsg.includes('ALREADY_EXISTS') ||
                errMsg.includes('FAILED_PRECONDITION')) {
                const createdTrial = await this.firestore.getDocument(`subscription_trials/${instituteId}`);
                if (createdTrial?.endAt && new Date(createdTrial.endAt).getTime() > Date.now()) {
                    return {
                        success: true,
                        instituteId,
                        planId: createdTrial.planId || trialPlan.id,
                        trialEndsAt: createdTrial.endAt,
                        durationDays: DEFAULT_TRIAL_DAYS,
                        licenseKey: createdTrial.licenseKey || licenseKey,
                        status: 'trial',
                        isExisting: true,
                    };
                }
                throw new ConflictError('Trial has already been consumed for this institute');
            }
            throw err;
        }
        return {
            success: true,
            instituteId,
            planId: trialPlan.id,
            planName: trialPlan.name,
            trialEndsAt: endAt.toISOString(),
            durationDays: DEFAULT_TRIAL_DAYS,
            licenseKey,
            status: 'trial',
        };
    }
    async grantAdminTrial(instituteId, durationDays, reason, adminUid, planIdOverride) {
        if (durationDays <= 0 || durationDays > 365) {
            throw new AppError('Trial duration must be between 1 and 365 days', 400);
        }
        const institute = await this.firestore.getDocument(`institutes/${instituteId}`);
        if (!institute) {
            throw new NotFoundError(`Institute ${instituteId} not found`);
        }
        const trialPlan = await resolveTrialPlan(this.firestore);
        const effectivePlanId = planIdOverride?.trim() || trialPlan.id;
        const startAt = nowUtc();
        const endAt = addDays(startAt, durationDays);
        const trialId = `admin_trial_${instituteId}_${Date.now()}`;
        const licenseKey = `LIC-ADMIN-${instituteId.substring(0, 8).toUpperCase()}-${Date.now().toString().slice(-4)}`;
        await this.firestore.commitBatchWrites([
            {
                update: {
                    name: `subscription_trials/${trialId}`,
                    fields: {
                        trialId,
                        instituteId,
                        planId: effectivePlanId,
                        durationDays,
                        startAt: startAt.toISOString(),
                        endAt: endAt.toISOString(),
                        grantedBy: adminUid,
                        reason: reason || 'Admin trial grant',
                        createdAt: nowIso(),
                    },
                },
            },
            {
                update: {
                    name: `institutes/${instituteId}`,
                    fields: {
                        trialUsed: true,
                        trialStartedAt: startAt.toISOString(),
                        trialEndsAt: endAt.toISOString(),
                        subscriptionStatus: 'trial',
                        activeSubscriptionId: null,
                        planTier: effectivePlanId,
                        licenseKey,
                        updatedAt: nowIso(),
                    },
                    updateMask: [
                        'trialUsed',
                        'trialStartedAt',
                        'trialEndsAt',
                        'subscriptionStatus',
                        'activeSubscriptionId',
                        'planTier',
                        'licenseKey',
                        'updatedAt',
                    ],
                },
            },
            {
                update: {
                    name: `institutes/${instituteId}/license/current`,
                    fields: {
                        licenseKey,
                        planId: effectivePlanId,
                        status: 'trial',
                        isTrial: true,
                        activatedAt: startAt.toISOString(),
                        validUntil: endAt.toISOString(),
                        updatedAt: nowIso(),
                    },
                    updateMask: [
                        'licenseKey',
                        'planId',
                        'status',
                        'isTrial',
                        'activatedAt',
                        'validUntil',
                        'updatedAt',
                    ],
                },
            },
            {
                update: {
                    name: `subscription_audit_logs/log_${Date.now()}`,
                    fields: {
                        action: 'ADMIN_TRIAL_GRANTED',
                        instituteId,
                        performedBy: adminUid,
                        oldValue: institute.subscriptionStatus || 'unknown',
                        newValue: `trial_${durationDays}d`,
                        reason: reason || 'Administrative trial grant',
                        timestamp: nowIso(),
                    },
                },
            },
        ]);
        return {
            success: true,
            instituteId,
            planId: effectivePlanId,
            trialEndsAt: endAt.toISOString(),
            durationDays,
            licenseKey,
            status: 'trial',
        };
    }
    async revokeSubscription(instituteId, reason, adminUid) {
        const institute = await this.firestore.getDocument(`institutes/${instituteId}`);
        if (!institute) {
            throw new NotFoundError(`Institute ${instituteId} not found`);
        }
        const writes = [
            {
                update: {
                    name: `institutes/${instituteId}`,
                    fields: {
                        subscriptionStatus: 'revoked',
                        trialUsed: true,
                        updatedAt: nowIso(),
                    },
                    updateMask: ['subscriptionStatus', 'trialUsed', 'updatedAt'],
                },
            },
            {
                update: {
                    name: `institutes/${instituteId}/license/current`,
                    fields: {
                        status: 'revoked',
                        validUntil: nowIso(),
                        updatedAt: nowIso(),
                    },
                    updateMask: ['status', 'validUntil', 'updatedAt'],
                },
            },
            {
                update: {
                    name: `subscription_audit_logs/log_${Date.now()}`,
                    fields: {
                        action: 'ADMIN_SUBSCRIPTION_REVOKED',
                        instituteId,
                        performedBy: adminUid,
                        oldValue: institute.subscriptionStatus || 'unknown',
                        newValue: 'revoked',
                        reason: reason || 'Administrative revocation',
                        timestamp: nowIso(),
                    },
                },
            },
        ];
        if (institute.activeSubscriptionId) {
            const subDoc = await this.firestore.getDocument(`subscriptions/${institute.activeSubscriptionId}`);
            if (subDoc) {
                writes.push({
                    update: {
                        name: `subscriptions/${institute.activeSubscriptionId}`,
                        fields: {
                            status: 'revoked',
                            updatedAt: nowIso(),
                        },
                        updateMask: ['status', 'updatedAt'],
                    },
                });
            }
        }
        await this.firestore.commitBatchWrites(writes);
        return {
            success: true,
            instituteId,
            status: 'revoked',
            message: 'Subscription or trial successfully revoked',
        };
    }
}

// === src/subscription/backup-quota-service.ts ===
function getUtcDateKeyAndReset(now = nowUtc()) {
    const y = now.getUTCFullYear();
    const m = String(now.getUTCMonth() + 1).padStart(2, '0');
    const d = String(now.getUTCDate()).padStart(2, '0');
    const nextMidnight = new Date(Date.UTC(y, now.getUTCMonth(), now.getUTCDate() + 1, 0, 0, 0, 0));
    return {
        dateKey: `${y}-${m}-${d}`,
        resetAt: nextMidnight.toISOString(),
    };
}
class BackupQuotaService {
    firestore;
    env;
    constructor(firestore, env) {
        this.firestore = firestore;
        this.env = env;
    }
    resolveConfiguredDefaultLimit() {
        const raw = Number(this.env?.DEFAULT_BACKUP_RESTORE_DAILY_LIMIT ?? DEFAULT_DAILY_BACKUP_RESTORE_LIMIT);
        return Number.isFinite(raw) && raw > 0 ? Math.floor(raw) : DEFAULT_DAILY_BACKUP_RESTORE_LIMIT;
    }
    /**
     * Reads the current daily backup/restore quota without consuming a slot.
     */
    async getQuotaStatus(instituteId) {
        const subService = new SubscriptionService(this.firestore, this.env);
        const status = await subService.getSubscriptionStatus(instituteId);
        const { dateKey, resetAt } = getUtcDateKeyAndReset();
        const planLimit = status.quotas?.dailyBackupRestoreLimit ?? this.resolveConfiguredDefaultLimit();
        const isUnlimited = planLimit < 0 || planLimit >= 999999;
        const limit = status.isValid && status.featurePermissions.cloudSync === 'full'
            ? (isUnlimited ? 999999 : Math.max(0, planLimit))
            : 0;
        const instDoc = await this.firestore.getDocument(`institutes/${instituteId}`);
        const rawUsed = instDoc && instDoc.backupOpsDate === dateKey
            ? Math.max(0, Number(instDoc.backupOpsCount || 0))
            : 0;
        const remaining = Math.max(0, limit - rawUsed);
        return {
            dateKey,
            used: rawUsed,
            limit,
            remaining,
            resetAt,
            canOperate: status.isValid && status.featurePermissions.cloudSync === 'full' && remaining > 0,
        };
    }
    /**
     * Authorizes and atomically consumes 1 combined daily backup/restore slot
     * using optimistic concurrency control (`currentDocument.updateTime`) + requestId idempotency.
     */
    async authorizeOperation(instituteId, operation, requestId) {
        if (operation !== 'backup' && operation !== 'restore') {
            throw new AppError("operation must be 'backup' or 'restore'", 400, 'INVALID_OPERATION');
        }
        const trimmedReqId = requestId.trim();
        if (!trimmedReqId || trimmedReqId.length < 4 || trimmedReqId.length > 128) {
            throw new AppError('Valid requestId (4-128 chars) is required', 400, 'INVALID_REQUEST_ID');
        }
        // 1. Validate subscription and cloudSync entitlement first (consumes ZERO slots on rejection)
        const subService = new SubscriptionService(this.firestore, this.env);
        const status = await subService.getSubscriptionStatus(instituteId);
        if (!status.isValid || status.featurePermissions.cloudSync !== 'full') {
            throw new ForbiddenError('Cloud backup and restore require an active subscription or trial with Cloud Sync enabled.');
        }
        const planLimit = status.quotas?.dailyBackupRestoreLimit ?? this.resolveConfiguredDefaultLimit();
        const isUnlimited = planLimit < 0 || planLimit >= 999999;
        const limit = isUnlimited ? 999999 : Math.max(0, planLimit);
        if (limit <= 0) {
            throw new ForbiddenError('Cloud backup/restore is not included in your current plan.');
        }
        const { dateKey, resetAt } = getUtcDateKeyAndReset();
        const usageDocPath = `institutes/${instituteId}/usage/backup_${dateKey}`;
        const idempDocPath = `institutes/${instituteId}/backup_ops_log/${trimmedReqId}`;
        // 2. Idempotency check so network retries of the SAME logical backup/restore don't double-charge
        const existingOp = await this.firestore.getDocument(idempDocPath);
        if (existingOp && existingOp.dateKey === dateKey) {
            return {
                authorized: true,
                operation: existingOp.operation || operation,
                requestId: trimmedReqId,
                dateKey,
                used: existingOp.used ?? 1,
                limit: existingOp.limit ?? limit,
                remaining: existingOp.remaining ?? Math.max(0, limit - (existingOp.used ?? 1)),
                resetAt: existingOp.resetAt || resetAt,
                canOperate: (existingOp.remaining ?? 0) > 0,
                idempotentReplay: true,
            };
        }
        // 3. Atomic increment loop with optimistic concurrency control (up to 4 retries)
        for (let attempt = 0; attempt < 4; attempt++) {
            const [instDoc, usageDoc] = await Promise.all([
                this.firestore.getDocument(`institutes/${instituteId}`),
                this.firestore.getDocument(usageDocPath),
            ]);
            const currentFromUsage = usageDoc ? Number(usageDoc.count || 0) : null;
            const currentFromInst = instDoc && instDoc.backupOpsDate === dateKey ? Number(instDoc.backupOpsCount || 0) : 0;
            const currentUsed = Math.max(0, currentFromUsage ?? currentFromInst);
            if (currentUsed >= limit) {
                throw new AppError(`Daily cloud backup/restore limit reached (${limit}/${limit}). Next reset at ${resetAt}.`, 429, 'BACKUP_DAILY_LIMIT_REACHED');
            }
            const nextUsed = currentUsed + 1;
            const remaining = Math.max(0, limit - nextUsed);
            const writes = [
                {
                    currentDocument: usageDoc?._updateTime
                        ? { updateTime: usageDoc._updateTime }
                        : { exists: false },
                    update: {
                        name: usageDocPath,
                        fields: {
                            dateKey,
                            count: nextUsed,
                            limit,
                            lastOperation: operation,
                            lastRequestId: trimmedReqId,
                            updatedAt: nowIso(),
                        },
                    },
                },
                {
                    ...(instDoc?._updateTime ? { currentDocument: { updateTime: instDoc._updateTime } } : {}),
                    update: {
                        name: `institutes/${instituteId}`,
                        fields: {
                            backupOpsDate: dateKey,
                            backupOpsCount: nextUsed,
                            backupOpsLimit: limit,
                            updatedAt: nowIso(),
                        },
                        updateMask: ['backupOpsDate', 'backupOpsCount', 'backupOpsLimit', 'updatedAt'],
                    },
                },
                {
                    currentDocument: { exists: false },
                    update: {
                        name: idempDocPath,
                        fields: {
                            requestId: trimmedReqId,
                            operation,
                            dateKey,
                            used: nextUsed,
                            limit,
                            remaining,
                            resetAt,
                            createdAt: nowIso(),
                        },
                    },
                },
            ];
            try {
                await this.firestore.commitBatchWrites(writes);
                return {
                    authorized: true,
                    operation,
                    requestId: trimmedReqId,
                    dateKey,
                    used: nextUsed,
                    limit,
                    remaining,
                    resetAt,
                    canOperate: remaining > 0,
                };
            }
            catch (err) {
                const msg = err instanceof Error ? err.message : String(err);
                const isConflict = msg.includes('FAILED_PRECONDITION') ||
                    msg.includes('ALREADY_EXISTS') ||
                    msg.includes('ABORTED') ||
                    msg.includes('409') ||
                    msg.includes('412');
                if (isConflict && attempt < 3) {
                    // Check idempotency again in case a duplicate concurrent request succeeded
                    const replay = await this.firestore.getDocument(idempDocPath);
                    if (replay && replay.dateKey === dateKey) {
                        return {
                            authorized: true,
                            operation: replay.operation || operation,
                            requestId: trimmedReqId,
                            dateKey,
                            used: replay.used ?? 1,
                            limit: replay.limit ?? limit,
                            remaining: replay.remaining ?? 0,
                            resetAt: replay.resetAt || resetAt,
                            canOperate: (replay.remaining ?? 0) > 0,
                            idempotentReplay: true,
                        };
                    }
                    continue;
                }
                throw err;
            }
        }
        throw new AppError('Could not reserve daily backup operation slot due to contention', 409, 'CONTENTION');
    }
}

// === src/subscription/payment-service.ts ===
/**
 * Decodes a 64-character hexadecimal signature string into a 32-byte Uint8Array.
 * Returns null if length is not exactly 64 or if non-hex characters are present.
 */
function hexToBytes(hex) {
    if (!hex || typeof hex !== 'string')
        return null;
    const trimmed = hex.trim();
    if (trimmed.length !== 64) {
        return null;
    }
    const bytes = new Uint8Array(32);
    for (let i = 0; i < 64; i += 2) {
        const byte = parseInt(trimmed.slice(i, i + 2), 16);
        if (Number.isNaN(byte)) {
            return null;
        }
        bytes[i / 2] = byte;
    }
    return bytes;
}
/**
 * Constant-time byte comparison using invariant bitwise XOR accumulation loop.
 * Compatible with Cloudflare Workers (workerd) runtime without Node.js crypto.timingSafeEqual.
 */
function timingSafeEqualBytes(a, b) {
    if (!a || !b || a.byteLength !== b.byteLength) {
        return false;
    }
    let diff = 0;
    for (let i = 0; i < a.byteLength; i++) {
        diff |= a[i] ^ b[i];
    }
    return diff === 0;
}
/**
 * Constant-time UTF-8 string comparison to prevent timing side-channels on API keys/secrets.
 */
function timingSafeEqualStrings(a, b) {
    const encoder = new TextEncoder();
    const bufA = encoder.encode(a);
    const bufB = encoder.encode(b);
    if (bufA.byteLength !== bufB.byteLength) {
        // Run dummy comparison of equal length before returning false
        timingSafeEqualBytes(bufA, bufA);
        return false;
    }
    return timingSafeEqualBytes(bufA, bufB);
}
/**
 * Validates a Razorpay HMAC-SHA256 hex signature against an expected ArrayBuffer
 * in constant time without timing side-channel leakage.
 */
function verifySignatureConstantTime(expectedBuffer, receivedHex) {
    const receivedBytes = hexToBytes(receivedHex);
    if (!receivedBytes) {
        return false;
    }
    const expectedBytes = new Uint8Array(expectedBuffer);
    return timingSafeEqualBytes(expectedBytes, receivedBytes);
}
class PaymentService {
    env;
    firestore;
    constructor(env, firestore) {
        this.env = env;
        this.firestore = firestore;
    }
    isConfigured() {
        return Boolean(this.env.RAZORPAY_KEY_ID &&
            this.env.RAZORPAY_KEY_SECRET &&
            this.env.RAZORPAY_KEY_ID.trim().length > 0 &&
            this.env.RAZORPAY_KEY_SECRET.trim().length > 0);
    }
    async getActivePlans() {
        return await resolveDynamicPlans(this.firestore, {
            includeArchived: false,
            includeInactive: false,
        });
    }
    async getAllPlans() {
        return await resolveDynamicPlans(this.firestore, {
            includeArchived: true,
            includeInactive: true,
        });
    }
    async createOrder(instituteId, planId, userUid, isAnnual = false) {
        const plans = await this.getActivePlans();
        const plan = findPlanById(plans, planId, { allowInactiveOrArchived: false, fallbackFirst: false });
        if (!plan) {
            throw new AppError(`Invalid or inactive plan ID: ${planId}`, 400);
        }
        const effectivePrice = isAnnual
            ? (plan.annualPrice || plan.price * 12)
            : plan.price;
        const currency = (plan.currency || 'INR').toUpperCase();
        if (!this.isConfigured()) {
            return {
                success: false,
                configured: false,
                code: 'PAYMENT_GATEWAY_NOT_CONFIGURED',
                message: 'Razorpay payment gateway credentials (RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET) are not configured on the backend. Subscriptions cannot be purchased yet. Please use the 7-day trial or contact institute administration.',
                planId: plan.id,
                amount: effectivePrice,
                amountINR: effectivePrice,
                currency,
                currencySymbol: plan.currencySymbol,
                isAnnual: Boolean(isAnnual),
            };
        }
        // Call Razorpay API to generate order
        const amountInSmallestUnit = Math.round(effectivePrice * 100);
        const authHeader = btoa(`${this.env.RAZORPAY_KEY_ID}:${this.env.RAZORPAY_KEY_SECRET}`);
        // Generate collision-resistant receipt ID: <=40 chars, prefixed, UUID-based
        // Format: rcpt_<8-char-institute>_<12-char-uuid> = ~25 chars total
        const receiptId = `rcpt_${instituteId.substring(0, 8)}_${crypto.randomUUID().replace(/-/g, '').slice(0, 12)}`;
        const res = await fetch('https://api.razorpay.com/v1/orders', {
            method: 'POST',
            headers: {
                Authorization: `Basic ${authHeader}`,
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                amount: amountInSmallestUnit,
                currency,
                receipt: receiptId,
                notes: {
                    instituteId,
                    planId: plan.id,
                    planVersion: String(plan.version),
                    isAnnual: String(Boolean(isAnnual)),
                    requestedBy: userUid,
                },
            }),
        });
        if (!res.ok) {
            const err = await res.text();
            console.error('Razorpay order creation error:', err);
            throw new AppError('Failed to initialize payment order with gateway', 502);
        }
        const orderData = (await res.json());
        // Record order in Firestore for plan and price binding verification
        await this.firestore.setDocument(`institutes/${instituteId}/subscription_orders/${orderData.id}`, {
            orderId: orderData.id,
            instituteId,
            planId: plan.id,
            planVersion: plan.version,
            planSnapshot: plan,
            amount: effectivePrice,
            isAnnual: Boolean(isAnnual),
            currency,
            status: 'created',
            createdAt: nowIso(),
        });
        return {
            success: true,
            configured: true,
            orderId: orderData.id,
            keyId: this.env.RAZORPAY_KEY_ID,
            amount: orderData.amount,
            currency: orderData.currency || currency,
            currencySymbol: plan.currencySymbol,
            planId: plan.id,
            planName: plan.name,
            isAnnual: Boolean(isAnnual),
        };
    }
    async verifyPayment(params) {
        const { instituteId, planId, paymentId, orderId, signature, userUid } = params;
        if (!paymentId || !orderId || !signature) {
            throw new AppError('Missing paymentId, orderId, or signature for verification', 400);
        }
        if (!this.isConfigured()) {
            return {
                success: false,
                configured: false,
                code: 'PAYMENT_GATEWAY_NOT_CONFIGURED',
                message: 'Payment verification is disabled: Razorpay credentials are not yet configured on the server. No fake activations are permitted.',
            };
        }
        // Validate plan exists (allow active or archived if bound to an existing created order)
        const plans = await this.getAllPlans();
        const plan = findPlanById(plans, planId, { allowInactiveOrArchived: true, fallbackFirst: false });
        if (!plan) {
            throw new AppError(`Invalid plan ID: ${planId}`, 400, 'INVALID_PLAN_ID');
        }
        // Verify HMAC-SHA256 signature first to guarantee cryptographic authenticity
        const secret = this.env.RAZORPAY_KEY_SECRET;
        const encoder = new TextEncoder();
        const keyData = encoder.encode(secret);
        const key = await crypto.subtle.importKey('raw', keyData, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
        const payload = `${orderId}|${paymentId}`;
        const signatureBuffer = await crypto.subtle.sign('HMAC', key, encoder.encode(payload));
        if (!verifySignatureConstantTime(signatureBuffer, signature)) {
            throw new AppError('Invalid payment signature verification failed', 400, 'INVALID_SIGNATURE');
        }
        // Derive idempotency key from paymentId + orderId if not provided (Razorpay guarantees unique pair)
        const idempotencyKey = params.idempotencyKey || `pay_${paymentId}_${orderId}`;
        const idempotencyDocPath = `subscription_idempotency/${instituteId}_${idempotencyKey}`;
        // Check scoped idempotency cache with parameter binding validation
        const cachedIdempotency = await this.firestore.getDocument(idempotencyDocPath);
        if (cachedIdempotency) {
            // Validate that stored parameters match incoming request exactly BEFORE checking result
            // Core identity parameters (always validated)
            if (cachedIdempotency.paymentId !== paymentId ||
                cachedIdempotency.orderId !== orderId ||
                cachedIdempotency.instituteId !== instituteId ||
                cachedIdempotency.planId !== plan.id) {
                throw new ConflictError('Idempotency key reuse detected with mismatched payment parameters (order_id/payment_id/instituteId/planId)');
            }
            // Optional: validate amount/currency only if present in cached document
            if (cachedIdempotency.amount !== undefined) {
                const isAnnualOrder = Boolean(cachedIdempotency.result?.isAnnual);
                const expectedPrice = isAnnualOrder ? (plan.annualPrice || plan.price * 12) : plan.price;
                if (cachedIdempotency.amount !== expectedPrice) {
                    throw new ConflictError('Idempotency key reuse detected with mismatched payment amount');
                }
            }
            if (cachedIdempotency.currency !== undefined) {
                const expectedCurrency = (plan.currency || 'INR').toUpperCase();
                if (cachedIdempotency.currency !== expectedCurrency) {
                    throw new ConflictError('Idempotency key reuse detected with mismatched payment currency');
                }
            }
            if (cachedIdempotency.result) {
                return cachedIdempotency.result;
            }
        }
        // Verify plan & price binding against recorded order if present
        const orderDoc = await this.firestore.getDocument(`institutes/${instituteId}/subscription_orders/${orderId}`);
        const isAnnualOrder = Boolean(orderDoc?.isAnnual);
        const expectedPrice = isAnnualOrder
            ? (plan.annualPrice || plan.price * 12)
            : plan.price;
        const currency = (orderDoc?.currency || plan.currency || 'INR').toUpperCase();
        if (orderDoc) {
            if (orderDoc.planId && orderDoc.planId !== plan.id) {
                throw new AppError(`Payment tampering detected: Order ${orderId} was created for plan '${orderDoc.planId}', but verification requested '${plan.id}'`, 400, 'PLAN_MISMATCH');
            }
            if (orderDoc.amount && orderDoc.amount !== expectedPrice) {
                throw new AppError(`Payment tampering detected: Order amount ${orderDoc.amount} does not match expected plan price ${expectedPrice}`, 400, 'AMOUNT_MISMATCH');
            }
        }
        // Check duplicate payment
        const existingPayment = await this.firestore.getDocument(`subscription_payments/${paymentId}`);
        if (existingPayment) {
            throw new ConflictError(`Payment ${paymentId} has already been processed and activated`);
        }
        const startAt = nowUtc();
        const durationDays = isAnnualOrder ? 365 : (plan.durationDays || 30);
        const endAt = addDays(startAt, durationDays);
        const subscriptionId = `sub_${instituteId}_${Date.now()}`;
        const licenseKey = `LIC-PAID-${plan.id.toUpperCase()}-${Date.now().toString().slice(-6)}`;
        const result = {
            success: true,
            configured: true,
            subscriptionId,
            licenseKey,
            planId: plan.id,
            status: 'active',
            validUntil: endAt.toISOString(),
        };
        // Concurrency-safe atomic commit with existence precondition on subscription_payments/${paymentId}
        // Use cached idempotency isAnnual if available, otherwise fall back to orderDoc
        const finalIsAnnualOrder = Boolean(cachedIdempotency?.result?.isAnnual ?? orderDoc?.isAnnual ?? false);
        const finalExpectedPrice = finalIsAnnualOrder ? (plan.annualPrice || plan.price * 12) : plan.price;
        const finalCurrency = (orderDoc?.currency || plan.currency || 'INR').toUpperCase();
        try {
            await this.firestore.commitBatchWrites([
                {
                    currentDocument: { exists: false },
                    update: {
                        name: `subscription_payments/${paymentId}`,
                        fields: {
                            paymentId,
                            instituteId,
                            orderId,
                            razorpayPaymentId: paymentId,
                            planId: plan.id,
                            planVersion: plan.version,
                            amount: finalExpectedPrice,
                            isAnnual: finalIsAnnualOrder,
                            currency: finalCurrency,
                            status: 'captured',
                            subscriptionId,
                            verifiedAt: nowIso(),
                            createdAt: nowIso(),
                        },
                    },
                },
                {
                    update: {
                        name: `subscriptions/${subscriptionId}`,
                        fields: {
                            subscriptionId,
                            instituteId,
                            planId: plan.id,
                            planVersion: plan.version,
                            planName: plan.name,
                            planSnapshot: plan,
                            amount: finalExpectedPrice,
                            isAnnual: finalIsAnnualOrder,
                            currency: finalCurrency,
                            currencySymbol: plan.currencySymbol,
                            status: 'active',
                            startAt: startAt.toISOString(),
                            endAt: endAt.toISOString(),
                            source: 'razorpay',
                            paymentId,
                            licenseKey,
                            createdBy: userUid,
                            createdAt: nowIso(),
                            updatedAt: nowIso(),
                        },
                    },
                },
                {
                    update: {
                        name: `institutes/${instituteId}`,
                        fields: {
                            subscriptionStatus: 'active',
                            activeSubscriptionId: subscriptionId,
                            planTier: plan.id,
                            licenseKey,
                            updatedAt: nowIso(),
                        },
                        updateMask: [
                            'subscriptionStatus',
                            'activeSubscriptionId',
                            'planTier',
                            'licenseKey',
                            'updatedAt',
                        ],
                    },
                },
                {
                    update: {
                        name: `institutes/${instituteId}/license/current`,
                        fields: {
                            licenseKey,
                            planId: plan.id,
                            planVersion: plan.version,
                            status: 'active',
                            isTrial: false,
                            paymentId,
                            activatedAt: startAt.toISOString(),
                            validUntil: endAt.toISOString(),
                            updatedAt: nowIso(),
                        },
                        updateMask: [
                            'licenseKey',
                            'planId',
                            'planVersion',
                            'status',
                            'isTrial',
                            'paymentId',
                            'activatedAt',
                            'validUntil',
                            'updatedAt',
                        ],
                    },
                },
                {
                    update: {
                        name: `subscription_audit_logs/log_${Date.now()}`,
                        fields: {
                            action: 'PAYMENT_VERIFIED_SUBSCRIPTION_ACTIVATED',
                            instituteId,
                            performedBy: userUid,
                            oldValue: 'pending_or_trial',
                            newValue: `active_${plan.id}`,
                            reason: `Razorpay payment verified: ${paymentId}`,
                            timestamp: nowIso(),
                        },
                    },
                },
                {
                    update: {
                        name: idempotencyDocPath,
                        fields: {
                            result,
                            paymentId,
                            orderId,
                            instituteId,
                            planId: plan.id,
                            amount: finalExpectedPrice,
                            currency: finalCurrency,
                            createdAt: nowIso(),
                            expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(), // 24-hour TTL
                        },
                    },
                },
            ]);
        }
        catch (err) {
            const errMsg = err instanceof Error ? err.message : String(err);
            if (errMsg.includes('already exists') ||
                errMsg.includes('ALREADY_EXISTS') ||
                errMsg.includes('FAILED_PRECONDITION')) {
                throw new ConflictError(`Payment ${paymentId} has already been processed and activated`);
            }
            throw err;
        }
        return result;
    }
    async processWebhook(rawBody, signatureHeader) {
        const webhookSecret = this.env.RAZORPAY_WEBHOOK_SECRET;
        if (!webhookSecret || webhookSecret.trim().length === 0) {
            throw new AppError('Razorpay webhook secret is not configured on the server', 503);
        }
        if (!signatureHeader) {
            throw new AppError('Missing X-Razorpay-Signature header', 400);
        }
        // Verify webhook HMAC-SHA256 signature
        const encoder = new TextEncoder();
        const keyData = encoder.encode(webhookSecret);
        const key = await crypto.subtle.importKey('raw', keyData, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
        const signatureBuffer = await crypto.subtle.sign('HMAC', key, encoder.encode(rawBody));
        if (!verifySignatureConstantTime(signatureBuffer, signatureHeader)) {
            throw new AppError('Invalid webhook signature verification failed', 400, 'INVALID_WEBHOOK_SIGNATURE');
        }
        const event = JSON.parse(rawBody);
        // Log the incoming webhook event
        await this.firestore.setDocument(`subscription_audit_logs/webhook_${Date.now()}`, {
            action: `WEBHOOK_EVENT_${event.event.toUpperCase().replace(/\./g, '_')}`,
            event: event.event,
            timestamp: nowIso(),
        });
        if (event.event === 'payment.captured' || event.event === 'order.paid') {
            const paymentEntity = event.payload?.payment?.entity;
            const orderEntity = event.payload?.order?.entity;
            const paymentId = paymentEntity?.id;
            const orderId = paymentEntity?.order_id || orderEntity?.id;
            const instituteId = paymentEntity?.notes?.instituteId || orderEntity?.notes?.instituteId;
            const planId = paymentEntity?.notes?.planId || orderEntity?.notes?.planId || '';
            if (paymentId && orderId && instituteId) {
                // Use same idempotency key derivation as verifyPayment: pay_${paymentId}_${orderId}
                const idempotencyKey = `pay_${paymentId}_${orderId}`;
                const idempotencyDocPath = `subscription_idempotency/${instituteId}_${idempotencyKey}`;
                // Check idempotency cache first (converges with client verifyPayment)
                const cachedIdempotency = await this.firestore.getDocument(idempotencyDocPath);
                if (cachedIdempotency?.result) {
                    // Already processed via client or previous webhook - return success
                    return { success: true, event: event.event, received: true, idempotentReplay: true };
                }
                const existingPayment = await this.firestore.getDocument(`subscription_payments/${paymentId}`);
                if (!existingPayment) {
                    const plans = await this.getAllPlans();
                    const plan = findPlanById(plans, planId, {
                        allowInactiveOrArchived: true,
                        fallbackFirst: true,
                    });
                    if (!plan) {
                        throw new AppError(`Unable to resolve plan '${planId}' for webhook`, 400, 'INVALID_PLAN_ID');
                    }
                    const orderDoc = await this.firestore.getDocument(`institutes/${instituteId}/subscription_orders/${orderId}`);
                    const isAnnualOrder = Boolean(orderDoc?.isAnnual) ||
                        paymentEntity?.notes?.isAnnual === 'true' ||
                        orderEntity?.notes?.isAnnual === 'true';
                    const effectivePrice = orderDoc?.amount ??
                        (typeof paymentEntity?.amount === 'number' && paymentEntity.amount > 0
                            ? Math.round(paymentEntity.amount / 100)
                            : (isAnnualOrder ? (plan.annualPrice || plan.price * 12) : plan.price));
                    const currency = (orderDoc?.currency || paymentEntity?.currency || plan.currency || 'INR').toUpperCase();
                    const durationDays = isAnnualOrder ? 365 : (plan.durationDays || 30);
                    const startAt = nowUtc();
                    const endAt = addDays(startAt, durationDays);
                    const subscriptionId = `sub_${instituteId}_${Date.now()}`;
                    const licenseKey = `LIC-PAID-${plan.id.toUpperCase()}-${Date.now().toString().slice(-6)}`;
                    const result = {
                        success: true,
                        configured: true,
                        subscriptionId,
                        licenseKey,
                        planId: plan.id,
                        status: 'active',
                        validUntil: endAt.toISOString(),
                    };
                    await this.firestore.commitBatchWrites([
                        {
                            currentDocument: { exists: false },
                            update: {
                                name: `subscription_payments/${paymentId}`,
                                fields: {
                                    paymentId,
                                    instituteId,
                                    orderId,
                                    planId: plan.id,
                                    planVersion: plan.version,
                                    amount: effectivePrice,
                                    isAnnual: isAnnualOrder,
                                    currency,
                                    status: 'captured',
                                    subscriptionId,
                                    source: 'webhook',
                                    verifiedAt: nowIso(),
                                    createdAt: nowIso(),
                                },
                            },
                        },
                        {
                            update: {
                                name: `subscriptions/${subscriptionId}`,
                                fields: {
                                    subscriptionId,
                                    instituteId,
                                    planId: plan.id,
                                    planVersion: plan.version,
                                    planName: plan.name,
                                    planSnapshot: plan,
                                    amount: effectivePrice,
                                    isAnnual: isAnnualOrder,
                                    currency,
                                    currencySymbol: plan.currencySymbol,
                                    status: 'active',
                                    startAt: startAt.toISOString(),
                                    endAt: endAt.toISOString(),
                                    source: 'razorpay_webhook',
                                    paymentId,
                                    licenseKey,
                                    createdBy: instituteId,
                                    createdAt: nowIso(),
                                    updatedAt: nowIso(),
                                },
                            },
                        },
                        {
                            update: {
                                name: `institutes/${instituteId}`,
                                fields: {
                                    subscriptionStatus: 'active',
                                    activeSubscriptionId: subscriptionId,
                                    planTier: plan.id,
                                    licenseKey,
                                    updatedAt: nowIso(),
                                },
                                updateMask: [
                                    'subscriptionStatus',
                                    'activeSubscriptionId',
                                    'planTier',
                                    'licenseKey',
                                    'updatedAt',
                                ],
                            },
                        },
                        {
                            update: {
                                name: `institutes/${instituteId}/license/current`,
                                fields: {
                                    licenseKey,
                                    planId: plan.id,
                                    status: 'active',
                                    isTrial: false,
                                    paymentId,
                                    activatedAt: startAt.toISOString(),
                                    validUntil: endAt.toISOString(),
                                    updatedAt: nowIso(),
                                },
                                updateMask: [
                                    'licenseKey',
                                    'planId',
                                    'status',
                                    'isTrial',
                                    'paymentId',
                                    'activatedAt',
                                    'validUntil',
                                    'updatedAt',
                                ],
                            },
                        },
                        {
                            update: {
                                name: `subscription_audit_logs/log_${Date.now()}`,
                                fields: {
                                    action: 'PAYMENT_VERIFIED_SUBSCRIPTION_ACTIVATED',
                                    instituteId,
                                    performedBy: 'webhook',
                                    oldValue: 'pending_or_trial',
                                    newValue: `active_${plan.id}`,
                                    reason: `Razorpay webhook payment captured: ${paymentId}`,
                                    timestamp: nowIso(),
                                },
                            },
                        },
                        {
                            update: {
                                name: idempotencyDocPath,
                                fields: {
                                    result,
                                    paymentId,
                                    orderId,
                                    instituteId,
                                    planId: plan.id,
                                    amount: effectivePrice,
                                    currency,
                                    createdAt: nowIso(),
                                    expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(), // 24-hour TTL
                                },
                            },
                        },
                    ]);
                }
            }
        }
        return { success: true, event: event.event, received: true };
    }
}

// === src/subscription/expiry-service.ts ===
class ExpiryService {
    env;
    firestore;
    constructor(env, firestore) {
        this.env = env;
        this.firestore = firestore;
    }
    async processDailyExpirations() {
        let processed = 0;
        let expired = 0;
        let notificationsSent = 0;
        // Query institutes that have trial or active status in batches
        const activeInstitutes = await this.firestore.runQuery('institutes', [{ field: 'subscriptionStatus', op: 'EQUAL', value: 'active' }], 100);
        const trialInstitutes = await this.firestore.runQuery('institutes', [{ field: 'subscriptionStatus', op: 'EQUAL', value: 'trial' }], 100);
        const candidates = [...activeInstitutes, ...trialInstitutes];
        for (const inst of candidates) {
            processed++;
            const instituteId = inst._id || inst.id;
            if (!instituteId)
                continue;
            let endAt = inst.trialEndsAt || null;
            if (inst.activeSubscriptionId) {
                const sub = await this.firestore.getDocument(`subscriptions/${inst.activeSubscriptionId}`);
                if (sub?.endAt)
                    endAt = sub.endAt;
            }
            if (!endAt)
                continue;
            const expiryDate = new Date(endAt);
            const daysLeft = remainingDays(expiryDate);
            // Check if expired
            if (isPast(expiryDate)) {
                await this.firestore.setDocument(`institutes/${instituteId}`, {
                    subscriptionStatus: 'expired',
                    updatedAt: nowIso(),
                });
                await this.firestore.setDocument(`institutes/${instituteId}/license/current`, {
                    status: 'expired',
                    updatedAt: nowIso(),
                });
                if (inst.activeSubscriptionId) {
                    await this.firestore.setDocument(`subscriptions/${inst.activeSubscriptionId}`, {
                        status: 'expired',
                        updatedAt: nowIso(),
                    });
                }
                expired++;
                // Send expiry notification with idempotency check
                const sent = await this.sendNotificationIfPending(instituteId, 'expiry_0d', 'Subscription Expired', 'Your RyuBreed Academia subscription has expired. Renew to resume cloud operations.');
                if (sent)
                    notificationsSent++;
                continue;
            }
            // Pre-expiry notifications: 7 days, 2 days, 1 day (using resilient range brackets with marker deduplication)
            if (daysLeft <= 7 && daysLeft > 2) {
                const sent = await this.sendNotificationIfPending(instituteId, 'reminder_7d', 'Subscription Reminder', 'Your RyuBreed Academia subscription expires in 7 days.');
                if (sent)
                    notificationsSent++;
            }
            else if (daysLeft <= 2 && daysLeft > 1) {
                const sent = await this.sendNotificationIfPending(instituteId, 'reminder_2d', 'Subscription Reminder', 'Your RyuBreed Academia subscription expires in 2 days.');
                if (sent)
                    notificationsSent++;
            }
            else if (daysLeft <= 1 && daysLeft > 0) {
                const sent = await this.sendNotificationIfPending(instituteId, 'reminder_1d', 'Subscription Expiring Tomorrow', 'Your RyuBreed Academia subscription expires tomorrow.');
                if (sent)
                    notificationsSent++;
            }
        }
        return { processed, expired, notificationsSent };
    }
    async sendNotificationIfPending(instituteId, markerKey, title, body) {
        const markerPath = `institutes/${instituteId}/notification_markers/${markerKey}`;
        const existing = await this.firestore.getDocument(markerPath);
        // 1. If already successfully delivered or permanently marked:
        if (existing?.status === 'sent' || existing?.status === 'no_token' || existing?.fcmSent === true) {
            return false;
        }
        // 2. Concurrency protection: If currently 'sending' within last 5 minutes, do not overlap
        if (existing?.status === 'sending' && existing?.lastAttemptAt) {
            const elapsed = Date.now() - new Date(existing.lastAttemptAt).getTime();
            if (elapsed < 5 * 60 * 1000) {
                return false;
            }
        }
        // 3. Mark as 'sending' with incremented attempt count
        const attemptCount = (existing?.attempts || 0) + 1;
        await this.firestore.setDocument(markerPath, {
            markerKey,
            status: 'sending',
            attempts: attemptCount,
            lastAttemptAt: nowIso(),
            title,
            body,
        });
        // 4. Record in-app notification if first attempt
        if (attemptCount === 1) {
            await this.firestore
                .createDocument(`institutes/${instituteId}`, 'notifications', {
                title,
                message: body,
                type: 'subscription',
                createdAt: nowIso(),
                read: false,
            })
                .catch((e) => console.warn('In-app notification write notice:', e));
        }
        // 5. Fetch device FCM token if available (supports both settings/fcm and root institute doc)
        const deviceDoc = await this.firestore.getDocument(`institutes/${instituteId}/settings/fcm`);
        const instDoc = await this.firestore.getDocument(`institutes/${instituteId}`);
        const token = deviceDoc?.fcmToken || instDoc?.fcmToken;
        if (!token || token.trim().length === 0) {
            // No mobile device token registered; mark as 'no_token'
            await this.firestore.setDocument(markerPath, {
                markerKey,
                status: 'no_token',
                sentAt: nowIso(),
                title,
                body,
                fcmSent: false,
                note: 'No FCM device token registered for institute',
            });
            return true;
        }
        // 6. Deliver FCM notification
        const fcmSuccess = await sendFcmNotification(this.env, {
            token,
            title,
            body,
            data: {
                type: 'subscription_alert',
                instituteId,
            },
        });
        if (fcmSuccess) {
            // Successfully sent! Permanently mark as 'sent'
            await this.firestore.setDocument(markerPath, {
                markerKey,
                status: 'sent',
                sentAt: nowIso(),
                title,
                body,
                fcmSent: true,
                attempts: attemptCount,
            });
            return true;
        }
        else {
            // Failed! Mark as 'failed' so next Cron execution can retry
            await this.firestore.setDocument(markerPath, {
                markerKey,
                status: 'failed',
                lastFailureAt: nowIso(),
                title,
                body,
                fcmSent: false,
                attempts: attemptCount,
                error: 'FCM_DELIVERY_FAILED',
            });
            return false;
        }
    }
}

// === src/admin/admin-service.ts ===
class AdminService {
    firestore;
    constructor(firestore) {
        this.firestore = firestore;
    }
    async listInstitutes(queryText, limit = 200) {
        const list = await this.firestore.runQuery('institutes', [], limit);
        if (!queryText || queryText.trim().length === 0) {
            return list;
        }
        const q = queryText.toLowerCase().trim();
        return list.filter((inst) => {
            const name = String(inst.name || '').toLowerCase();
            const email = String(inst.email || '').toLowerCase();
            const id = String(inst._id || inst.id || '').toLowerCase();
            return name.includes(q) || email.includes(q) || id.includes(q);
        });
    }
    async listSubscriptions(statusFilter, limit = 200) {
        const filters = statusFilter && statusFilter !== 'all'
            ? [{ field: 'status', op: 'EQUAL', value: statusFilter }]
            : [];
        return this.firestore.runQuery('subscriptions', filters, limit);
    }
    async getSubscription(subscriptionId) {
        const sub = await this.firestore.getDocument(`subscriptions/${subscriptionId}`);
        if (!sub) {
            throw new NotFoundError(`Subscription ${subscriptionId} not found`);
        }
        return sub;
    }
    async activateSubscription(instituteId, planTier, durationMonths, reason, adminUid, durationDaysOverride) {
        if ((durationDaysOverride !== undefined && (durationDaysOverride < 1 || durationDaysOverride > 3650)) ||
            (durationDaysOverride === undefined && (durationMonths < 1 || durationMonths > 60))) {
            throw new AppError('Duration must be between 1 and 60 months (or 1-3650 days)', 400, 'INVALID_INPUT');
        }
        const institute = await this.firestore.getDocument(`institutes/${instituteId}`);
        if (!institute) {
            throw new NotFoundError(`Institute ${instituteId} not found`);
        }
        const plans = await resolveDynamicPlans(this.firestore, {
            includeArchived: false,
            includeInactive: true,
        });
        const matchedPlan = findPlanById(plans, planTier, {
            allowInactiveOrArchived: true,
            fallbackFirst: false,
        });
        if (!matchedPlan) {
            throw new AppError(`Subscription plan '${planTier}' not found`, 404, 'PLAN_NOT_FOUND');
        }
        const startAt = nowUtc();
        const durationDays = durationDaysOverride !== undefined
            ? Math.round(durationDaysOverride)
            : (durationMonths % 12 === 0
                ? (durationMonths / 12) * 365
                : Math.round(durationMonths * (matchedPlan.durationDays || 30)));
        const endAt = addDays(startAt, durationDays);
        const subscriptionId = `sub_${instituteId}_${Date.now()}`;
        const licenseKey = `LIC-ADMIN-${matchedPlan.id.toUpperCase()}-${Date.now().toString().slice(-6)}`;
        await this.firestore.commitBatchWrites([
            {
                update: {
                    name: `subscriptions/${subscriptionId}`,
                    fields: {
                        subscriptionId,
                        instituteId,
                        planId: matchedPlan.id,
                        planVersion: matchedPlan.version,
                        planName: matchedPlan.name,
                        planSnapshot: matchedPlan,
                        amount: 0,
                        planPrice: matchedPlan.price,
                        planPriceINR: matchedPlan.price,
                        currency: matchedPlan.currency,
                        currencySymbol: matchedPlan.currencySymbol,
                        status: 'active',
                        startAt: startAt.toISOString(),
                        endAt: endAt.toISOString(),
                        source: 'admin_manual',
                        licenseKey,
                        createdBy: adminUid,
                        reason: reason || `Admin plan activation (${durationDays} days)`,
                        createdAt: nowIso(),
                        updatedAt: nowIso(),
                    },
                },
            },
            {
                update: {
                    name: `institutes/${instituteId}`,
                    fields: {
                        subscriptionStatus: 'active',
                        activeSubscriptionId: subscriptionId,
                        planTier: matchedPlan.id,
                        licenseKey,
                        updatedAt: nowIso(),
                    },
                    updateMask: [
                        'subscriptionStatus',
                        'activeSubscriptionId',
                        'planTier',
                        'licenseKey',
                        'updatedAt',
                    ],
                },
            },
            {
                update: {
                    name: `institutes/${instituteId}/license/current`,
                    fields: {
                        licenseKey,
                        planId: matchedPlan.id,
                        planVersion: matchedPlan.version,
                        status: 'active',
                        isTrial: false,
                        activatedAt: startAt.toISOString(),
                        validUntil: endAt.toISOString(),
                        updatedAt: nowIso(),
                    },
                    updateMask: [
                        'licenseKey',
                        'planId',
                        'planVersion',
                        'status',
                        'isTrial',
                        'activatedAt',
                        'validUntil',
                        'updatedAt',
                    ],
                },
            },
            {
                update: {
                    name: `subscription_audit_logs/log_${Date.now()}`,
                    fields: {
                        action: 'ADMIN_PLAN_ACTIVATED',
                        instituteId,
                        performedBy: adminUid,
                        oldValue: institute.subscriptionStatus || 'none',
                        newValue: `${matchedPlan.id}_${durationDays}d`,
                        reason: reason || `Admin activated ${matchedPlan.name} for ${durationDays} days`,
                        timestamp: nowIso(),
                    },
                },
            },
        ]);
        return {
            success: true,
            subscriptionId,
            instituteId,
            planId: matchedPlan.id,
            planName: matchedPlan.name,
            currency: matchedPlan.currency,
            currencySymbol: matchedPlan.currencySymbol,
            licenseKey,
            status: 'active',
            startAt: startAt.toISOString(),
            endAt: endAt.toISOString(),
            validUntil: endAt.toISOString(),
        };
    }
    async extendSubscription(subscriptionId, days, reason, adminUid) {
        if (days <= 0 || days > 365) {
            throw new AppError('Extension days must be between 1 and 365', 400);
        }
        const sub = await this.firestore.getDocument(`subscriptions/${subscriptionId}`);
        if (sub && sub.instituteId) {
            const now = new Date();
            const currentEnd = sub.endAt ? new Date(sub.endAt) : now;
            const baseDate = currentEnd.getTime() > now.getTime() ? currentEnd : now;
            const newEnd = addDays(baseDate, days);
            await this.firestore.commitBatchWrites([
                {
                    update: {
                        name: `subscriptions/${subscriptionId}`,
                        fields: {
                            endAt: newEnd.toISOString(),
                            status: 'active',
                            updatedAt: nowIso(),
                        },
                        updateMask: ['endAt', 'status', 'updatedAt'],
                    },
                },
                {
                    update: {
                        name: `institutes/${sub.instituteId}`,
                        fields: {
                            subscriptionStatus: 'active',
                            updatedAt: nowIso(),
                        },
                        updateMask: ['subscriptionStatus', 'updatedAt'],
                    },
                },
                {
                    update: {
                        name: `institutes/${sub.instituteId}/license/current`,
                        fields: {
                            status: 'active',
                            validUntil: newEnd.toISOString(),
                            updatedAt: nowIso(),
                        },
                        updateMask: ['status', 'validUntil', 'updatedAt'],
                    },
                },
                {
                    update: {
                        name: `subscription_audit_logs/log_${Date.now()}`,
                        fields: {
                            action: 'ADMIN_SUBSCRIPTION_EXTENDED',
                            instituteId: sub.instituteId,
                            performedBy: adminUid,
                            oldValue: sub.endAt || 'none',
                            newValue: newEnd.toISOString(),
                            reason: reason || `Extended by ${days} days`,
                            timestamp: nowIso(),
                        },
                    },
                },
            ]);
            return {
                success: true,
                subscriptionId,
                instituteId: sub.instituteId,
                newEndAt: newEnd.toISOString(),
            };
        }
        // Also support extending trial licenses passed as `trial_<instituteId>` or `<instituteId>`
        const trialInstId = subscriptionId.startsWith('trial_')
            ? subscriptionId.slice('trial_'.length)
            : subscriptionId;
        const institute = await this.firestore.getDocument(`institutes/${trialInstId}`);
        if (!institute) {
            throw new NotFoundError(`Subscription ${subscriptionId} not found`);
        }
        const now = new Date();
        const currentEnd = institute.trialEndsAt ? new Date(institute.trialEndsAt) : now;
        const baseDate = currentEnd.getTime() > now.getTime() ? currentEnd : now;
        const newEnd = addDays(baseDate, days);
        await this.firestore.commitBatchWrites([
            {
                update: {
                    name: `institutes/${trialInstId}`,
                    fields: {
                        trialEndsAt: newEnd.toISOString(),
                        subscriptionStatus: 'trial',
                        updatedAt: nowIso(),
                    },
                    updateMask: ['trialEndsAt', 'subscriptionStatus', 'updatedAt'],
                },
            },
            {
                update: {
                    name: `institutes/${trialInstId}/license/current`,
                    fields: {
                        status: 'trial',
                        isTrial: true,
                        validUntil: newEnd.toISOString(),
                        updatedAt: nowIso(),
                    },
                    updateMask: ['status', 'isTrial', 'validUntil', 'updatedAt'],
                },
            },
            {
                update: {
                    name: `subscription_audit_logs/log_${Date.now()}`,
                    fields: {
                        action: 'ADMIN_TRIAL_EXTENDED',
                        instituteId: trialInstId,
                        performedBy: adminUid,
                        oldValue: institute.trialEndsAt || 'none',
                        newValue: newEnd.toISOString(),
                        reason: reason || `Extended trial by ${days} days`,
                        timestamp: nowIso(),
                    },
                },
            },
        ]);
        return {
            success: true,
            subscriptionId,
            instituteId: trialInstId,
            newEndAt: newEnd.toISOString(),
        };
    }
    async listAuditLogs(limit = 100) {
        return this.firestore.runQuery('subscription_audit_logs', [], limit);
    }
    async createInstitute(input, adminUid) {
        const id = input.id.trim();
        const name = input.name.trim();
        const email = input.email.trim().toLowerCase();
        const phone = (input.phone || '').trim();
        if (!/^[a-zA-Z0-9_-]{3,128}$/.test(id)) {
            throw new AppError('Institute ID must be 3-128 characters (letters, numbers, hyphens, or underscores)', 400, 'INVALID_INSTITUTE_ID');
        }
        if (!name) {
            throw new AppError('Institute name is required', 400, 'INVALID_INPUT');
        }
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
            throw new AppError('Valid institute email is required', 400, 'INVALID_EMAIL');
        }
        const existing = await this.firestore.getDocument(`institutes/${id}`);
        if (existing) {
            throw new ConflictError(`Institute with ID '${id}' already exists`);
        }
        const now = nowIso();
        const docData = {
            id,
            name,
            email,
            phone,
            accountStatus: 'active',
            subscriptionStatus: 'unsubscribed',
            restrictedFeatures: {},
            createdAt: now,
            updatedAt: now,
            createdBy: adminUid,
        };
        await this.firestore.commitBatchWrites([
            {
                update: {
                    name: `institutes/${id}`,
                    fields: docData,
                },
                currentDocument: { exists: false },
            },
            {
                update: {
                    name: `subscription_audit_logs/log_${Date.now()}_${id.slice(0, 8)}`,
                    fields: {
                        action: 'INSTITUTE_CREATED',
                        instituteId: id,
                        performedBy: adminUid,
                        oldValue: 'none',
                        newValue: 'active',
                        reason: 'Admin institute creation',
                        timestamp: now,
                    },
                },
            },
        ]);
        return docData;
    }
    async updateInstituteProfile(instituteId, patch, adminUid) {
        const inst = await this.firestore.getDocument(`institutes/${instituteId}`);
        if (!inst) {
            throw new NotFoundError(`Institute ${instituteId} not found`);
        }
        const nextName = patch.name !== undefined ? patch.name.trim() : (inst.name || '');
        const nextEmail = patch.email !== undefined ? patch.email.trim().toLowerCase() : (inst.email || '');
        const nextPhone = patch.phone !== undefined ? patch.phone.trim() : (inst.phone || '');
        if (!nextName) {
            throw new AppError('Institute name cannot be empty', 400, 'INVALID_INPUT');
        }
        if (nextEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(nextEmail)) {
            throw new AppError('Valid institute email is required', 400, 'INVALID_EMAIL');
        }
        const now = nowIso();
        await this.firestore.commitBatchWrites([
            {
                update: {
                    name: `institutes/${instituteId}`,
                    fields: {
                        name: nextName,
                        email: nextEmail,
                        phone: nextPhone,
                        updatedAt: now,
                        updatedBy: adminUid,
                    },
                    updateMask: ['name', 'email', 'phone', 'updatedAt', 'updatedBy'],
                },
            },
            {
                update: {
                    name: `subscription_audit_logs/log_${Date.now()}_${instituteId.slice(0, 8)}`,
                    fields: {
                        action: 'INSTITUTE_UPDATED',
                        instituteId,
                        performedBy: adminUid,
                        oldValue: JSON.stringify({ name: inst.name || '', email: inst.email || '', phone: inst.phone || '' }),
                        newValue: JSON.stringify({ name: nextName, email: nextEmail, phone: nextPhone }),
                        reason: 'Admin profile update',
                        timestamp: now,
                    },
                },
            },
        ]);
        return {
            instituteId,
            name: nextName,
            email: nextEmail,
            phone: nextPhone,
            updatedAt: now,
        };
    }
    async setInstituteLifecycleStatus(instituteId, targetStatus, reason, adminUid) {
        const inst = await this.firestore.getDocument(`institutes/${instituteId}`);
        if (!inst) {
            throw new NotFoundError(`Institute ${instituteId} not found`);
        }
        const prevStatus = (inst.accountStatus || 'active').toLowerCase();
        const trimmedReason = (reason || '').trim();
        if ((targetStatus === 'suspended' || targetStatus === 'archived') && !trimmedReason) {
            throw new AppError(`Reason is required when setting institute to ${targetStatus}`, 400, 'REASON_REQUIRED');
        }
        const action = targetStatus === 'suspended'
            ? 'INSTITUTE_SUSPENDED'
            : targetStatus === 'archived'
                ? 'INSTITUTE_ARCHIVED'
                : prevStatus === 'archived'
                    ? 'INSTITUTE_RESTORED'
                    : 'INSTITUTE_REACTIVATED';
        const now = nowIso();
        await this.firestore.commitBatchWrites([
            {
                update: {
                    name: `institutes/${instituteId}`,
                    fields: {
                        accountStatus: targetStatus,
                        statusReason: trimmedReason || 'Lifecycle status updated',
                        updatedAt: now,
                        updatedBy: adminUid,
                    },
                    updateMask: ['accountStatus', 'statusReason', 'updatedAt', 'updatedBy'],
                },
            },
            {
                update: {
                    name: `subscription_audit_logs/log_${Date.now()}_${instituteId.slice(0, 8)}`,
                    fields: {
                        action,
                        instituteId,
                        performedBy: adminUid,
                        oldValue: prevStatus,
                        newValue: targetStatus,
                        reason: trimmedReason || action,
                        timestamp: now,
                    },
                },
            },
        ]);
        return {
            instituteId,
            previousStatus: prevStatus,
            accountStatus: targetStatus,
            updatedAt: now,
        };
    }
    async deleteInstitutePermanently(instituteId, confirmInstituteId, reason, adminUid) {
        const inst = await this.firestore.getDocument(`institutes/${instituteId}`);
        if (!inst) {
            throw new NotFoundError(`Institute ${instituteId} not found`);
        }
        if ((confirmInstituteId || '').trim() !== instituteId) {
            throw new AppError('Confirmation failed: confirmInstituteId must exactly match target instituteId', 400, 'CONFIRMATION_MISMATCH');
        }
        const trimmedReason = (reason || '').trim();
        if (!trimmedReason) {
            throw new AppError('Deletion reason is required', 400, 'REASON_REQUIRED');
        }
        const [subs, payments, trials, audits] = await Promise.all([
            this.firestore.runQuery('subscriptions', [{ field: 'instituteId', op: 'EQUAL', value: instituteId }], 5),
            this.firestore.runQuery('subscription_payments', [{ field: 'instituteId', op: 'EQUAL', value: instituteId }], 5),
            this.firestore.runQuery('subscription_trials', [{ field: 'instituteId', op: 'EQUAL', value: instituteId }], 5),
            this.firestore.runQuery('subscription_audit_logs', [{ field: 'instituteId', op: 'EQUAL', value: instituteId }], 5),
        ]);
        const blockers = [];
        if (subs.length > 0 || inst.activeSubscriptionId)
            blockers.push(`${subs.length || 1} subscription(s)`);
        if (payments.length > 0)
            blockers.push(`${payments.length} payment record(s)`);
        if (trials.length > 0 || inst.trialUsed)
            blockers.push(`${trials.length || 1} trial record(s)`);
        if (audits.length > 0)
            blockers.push(`${audits.length} audit log(s)`);
        const now = nowIso();
        if (blockers.length > 0) {
            await this.firestore.setDocument(`subscription_audit_logs/log_${Date.now()}_blk`, {
                action: 'INSTITUTE_DELETE_BLOCKED',
                instituteId,
                performedBy: adminUid,
                oldValue: inst.accountStatus || 'active',
                newValue: 'blocked',
                reason: `${trimmedReason} | Blocked by: ${blockers.join(', ')}`,
                timestamp: now,
            }).catch(() => { });
            throw new ConflictError(`Cannot permanently delete institute '${instituteId}': ${blockers.join(', ')} exist for financial/audit retention. Archive the institute instead.`);
        }
        await this.firestore.commitBatchWrites([
            {
                delete: `institutes/${instituteId}`,
            },
            {
                update: {
                    name: `subscription_audit_logs/log_${Date.now()}_del`,
                    fields: {
                        action: 'INSTITUTE_DELETED',
                        instituteId,
                        performedBy: adminUid,
                        oldValue: inst.accountStatus || 'active',
                        newValue: 'deleted',
                        reason: trimmedReason,
                        timestamp: now,
                    },
                },
            },
        ]);
        return { deleted: true, instituteId };
    }
    async listPayments(instituteId, limit = 200) {
        const filters = instituteId
            ? [{ field: 'instituteId', op: 'EQUAL', value: instituteId }]
            : [];
        const [payments, orders] = await Promise.all([
            this.firestore.runQuery('subscription_payments', filters, limit).catch(() => []),
            this.firestore.runQuery('subscription_orders', filters, limit).catch(() => []),
        ]);
        const seenOrders = new Set();
        const combined = [];
        for (const p of payments) {
            if (typeof p.orderId === 'string')
                seenOrders.add(p.orderId);
            combined.push({
                id: p._id || p.paymentId || '',
                paymentId: p.paymentId || p._id || '',
                orderId: p.orderId || '',
                instituteId: p.instituteId || '',
                subscriptionId: p.subscriptionId || null,
                planId: p.planId || '',
                amount: p.amount ?? p.amountINR ?? 0,
                currency: p.currency || 'INR',
                status: p.status || 'verified',
                verified: true,
                webhookProcessed: Boolean(p.webhookProcessed || p.source === 'webhook'),
                failureReason: p.failureReason || null,
                refundStatus: p.refundStatus || 'none',
                refundId: p.refundId || null,
                createdAt: p.createdAt || p.verifiedAt || null,
            });
        }
        for (const o of orders) {
            const oid = String(o.orderId || o._id || '');
            if (oid && seenOrders.has(oid))
                continue;
            combined.push({
                id: oid,
                paymentId: o.paymentId || null,
                orderId: oid,
                instituteId: o.instituteId || '',
                subscriptionId: o.subscriptionId || null,
                planId: o.planId || '',
                amount: o.amount ?? o.expectedAmount ?? 0,
                currency: o.currency || 'INR',
                status: o.status || 'pending',
                verified: o.status === 'paid' || o.status === 'verified',
                webhookProcessed: Boolean(o.webhookProcessed),
                failureReason: o.failureReason || null,
                refundStatus: o.refundStatus || 'none',
                refundId: o.refundId || null,
                createdAt: o.createdAt || null,
            });
        }
        return combined;
    }
    async listTrials(instituteId, limit = 200) {
        const filters = instituteId
            ? [{ field: 'instituteId', op: 'EQUAL', value: instituteId }]
            : [];
        return this.firestore.runQuery('subscription_trials', filters, limit);
    }
    async cancelSubscription(subscriptionId, reason, adminUid) {
        const trimmedReason = (reason || '').trim();
        if (!trimmedReason) {
            throw new AppError('Cancellation reason is required', 400, 'REASON_REQUIRED');
        }
        const sub = await this.firestore.getDocument(`subscriptions/${subscriptionId}`);
        if (!sub || !sub.instituteId) {
            throw new NotFoundError(`Subscription ${subscriptionId} not found`);
        }
        const now = nowIso();
        await this.firestore.commitBatchWrites([
            {
                update: {
                    name: `subscriptions/${subscriptionId}`,
                    fields: {
                        status: 'cancelled',
                        cancelledAt: now,
                        cancelReason: trimmedReason,
                        updatedAt: now,
                    },
                    updateMask: ['status', 'cancelledAt', 'cancelReason', 'updatedAt'],
                },
            },
            {
                update: {
                    name: `institutes/${sub.instituteId}`,
                    fields: { subscriptionStatus: 'cancelled', updatedAt: now },
                    updateMask: ['subscriptionStatus', 'updatedAt'],
                },
            },
            {
                update: {
                    name: `institutes/${sub.instituteId}/license/current`,
                    fields: { status: 'cancelled', updatedAt: now },
                    updateMask: ['status', 'updatedAt'],
                },
            },
            {
                update: {
                    name: `subscription_audit_logs/log_${Date.now()}_can`,
                    fields: {
                        action: 'ADMIN_SUBSCRIPTION_CANCELLED',
                        instituteId: sub.instituteId,
                        subscriptionId,
                        performedBy: adminUid,
                        oldValue: sub.status || 'unknown',
                        newValue: 'cancelled',
                        reason: trimmedReason,
                        timestamp: now,
                    },
                },
            },
        ]);
        return { success: true, subscriptionId, instituteId: sub.instituteId, status: 'cancelled' };
    }
    async restoreSubscription(subscriptionId, reason, adminUid) {
        const trimmedReason = (reason || '').trim();
        if (!trimmedReason) {
            throw new AppError('Restoration reason is required', 400, 'REASON_REQUIRED');
        }
        const sub = await this.firestore.getDocument(`subscriptions/${subscriptionId}`);
        if (!sub || !sub.instituteId) {
            throw new NotFoundError(`Subscription ${subscriptionId} not found`);
        }
        if (!sub.endAt || isPast(new Date(sub.endAt))) {
            throw new ConflictError('Cannot restore an expired subscription. Payment or valid extension is required.');
        }
        const nextStatus = sub.isTrial ? 'trial' : 'active';
        const now = nowIso();
        await this.firestore.commitBatchWrites([
            {
                update: {
                    name: `subscriptions/${subscriptionId}`,
                    fields: { status: nextStatus, updatedAt: now },
                    updateMask: ['status', 'updatedAt'],
                },
            },
            {
                update: {
                    name: `institutes/${sub.instituteId}`,
                    fields: {
                        subscriptionStatus: nextStatus,
                        activeSubscriptionId: subscriptionId,
                        updatedAt: now,
                    },
                    updateMask: ['subscriptionStatus', 'activeSubscriptionId', 'updatedAt'],
                },
            },
            {
                update: {
                    name: `institutes/${sub.instituteId}/license/current`,
                    fields: { status: nextStatus, updatedAt: now },
                    updateMask: ['status', 'updatedAt'],
                },
            },
            {
                update: {
                    name: `subscription_audit_logs/log_${Date.now()}_rst`,
                    fields: {
                        action: 'ADMIN_SUBSCRIPTION_RESTORED',
                        instituteId: sub.instituteId,
                        subscriptionId,
                        performedBy: adminUid,
                        oldValue: sub.status || 'unknown',
                        newValue: nextStatus,
                        reason: trimmedReason,
                        timestamp: now,
                    },
                },
            },
        ]);
        return { success: true, subscriptionId, instituteId: sub.instituteId, status: nextStatus };
    }
    async reconcilePayment(orderOrPaymentId, note, adminUid) {
        const trimmedNote = (note || '').trim();
        if (!trimmedNote) {
            throw new AppError('Reconciliation note is required', 400, 'REASON_REQUIRED');
        }
        const orderDoc = await this.firestore
            .getDocument(`subscription_orders/${orderOrPaymentId}`)
            .catch(() => null);
        const payDoc = orderDoc
            ? null
            : await this.firestore
                .getDocument(`subscription_payments/${orderOrPaymentId}`)
                .catch(() => null);
        const record = orderDoc || payDoc;
        if (!record) {
            throw new NotFoundError(`Payment or order '${orderOrPaymentId}' not found`);
        }
        const now = nowIso();
        await this.firestore.setDocument(`subscription_audit_logs/log_${Date.now()}_pay`, {
            action: 'ADMIN_PAYMENT_RECONCILED',
            instituteId: record.instituteId || 'unknown',
            targetId: orderOrPaymentId,
            performedBy: adminUid,
            oldValue: record.status || 'unknown',
            newValue: record.status || 'unknown',
            reason: trimmedNote,
            timestamp: now,
        });
        return {
            success: true,
            targetId: orderOrPaymentId,
            status: record.status || 'unknown',
            note: trimmedNote,
        };
    }
}

// === src/admin/analytics-service.ts ===
class AnalyticsService {
    firestore;
    constructor(firestore) {
        this.firestore = firestore;
    }
    async getOverview() {
        const [institutes, subscriptions, payments, plans] = await Promise.all([
            this.firestore.runQuery('institutes', [], 1000),
            this.firestore.runQuery('subscriptions', [], 1000),
            this.firestore.runQuery('subscription_payments', [], 1000),
            resolveDynamicPlans(this.firestore, { includeArchived: true, includeInactive: true }),
        ]);
        let activeSubscriptions = 0;
        let activeTrials = 0;
        let expiredSubscriptions = 0;
        let revokedSubscriptions = 0;
        let unsubscribedInstitutes = 0;
        let expiringSoon = 0;
        const planDistribution = {};
        for (const p of plans) {
            planDistribution[p.id] = { planId: p.id, planName: p.name, count: 0 };
        }
        const now = Date.now();
        const sevenDaysMs = 7 * 24 * 60 * 60 * 1000;
        for (const inst of institutes) {
            const status = String(inst.subscriptionStatus || '').toLowerCase();
            if (status === 'active') {
                activeSubscriptions++;
                const tier = String(inst.planTier || '');
                if (tier) {
                    if (!planDistribution[tier]) {
                        planDistribution[tier] = { planId: tier, planName: tier, count: 0 };
                    }
                    planDistribution[tier].count++;
                }
            }
            else if (status === 'trial') {
                activeTrials++;
            }
            else if (status === 'expired') {
                expiredSubscriptions++;
            }
            else if (status === 'revoked') {
                revokedSubscriptions++;
            }
            else {
                unsubscribedInstitutes++;
            }
            const endStr = inst.trialEndsAt || null;
            if (endStr && status === 'trial') {
                const endMs = new Date(endStr).getTime();
                if (endMs > now && endMs - now <= sevenDaysMs) {
                    expiringSoon++;
                }
            }
        }
        let totalRevenueINR = 0;
        const revenueByCurrency = {};
        for (const p of payments) {
            const amount = Number(p.amount || 0);
            if (!isNaN(amount) && amount > 0) {
                const curr = String(p.currency || 'INR').toUpperCase();
                revenueByCurrency[curr] = (revenueByCurrency[curr] || 0) + amount;
                if (curr === 'INR') {
                    totalRevenueINR += amount;
                }
            }
        }
        return {
            totalInstitutes: institutes.length,
            activeSubscriptions,
            activeTrials,
            expiredSubscriptions,
            revokedSubscriptions,
            unsubscribedInstitutes,
            totalSubscriptionsCount: subscriptions.length,
            trialsExpiringSoon: expiringSoon,
            totalRevenueINR,
            revenueByCurrency,
            verifiedPaymentsCount: payments.length,
            activePlansCount: plans.filter((p) => p.isActive && !p.archived).length,
            totalPlansCount: plans.length,
            planDistribution: Object.values(planDistribution),
            timestamp: new Date().toISOString(),
        };
    }
}

// === src/routes/public-routes.ts ===
async function handleHealth(firestore, origin = null) {
    let firestoreHealth = { healthy: true, latencyMs: 0 };
    if (firestore) {
        firestoreHealth = await firestore.checkHealth();
    }
    const isHealthy = firestoreHealth.healthy;
    return jsonResponse({
        success: isHealthy,
        status: isHealthy ? 'healthy' : 'degraded',
        service: 'ryubreed-subscription-api',
        timestamp: nowIso(),
        dependencies: {
            firestore: {
                status: isHealthy ? 'up' : 'down',
                latencyMs: firestoreHealth.latencyMs,
                ...(firestoreHealth.error ? { error: firestoreHealth.error } : {}),
            },
        },
    }, isHealthy ? 200 : 503, origin);
}
async function handlePlans(firestore, origin = null) {
    const catalog = await resolvePlanCatalogDoc(firestore);
    const activePlans = catalog.plans.filter((p) => p.isActive && !p.archived);
    return jsonResponse({
        success: true,
        plans: activePlans,
        plansVersion: catalog.plansVersion,
        trialDurationDays: catalog.trialDurationDays,
    }, 200, origin);
}
async function handleFeatures(firestore, origin = null) {
    const features = await resolveFeatureRegistry(firestore);
    return jsonResponse({
        success: true,
        features,
        alwaysAccessibleRoutes: ALWAYS_ACCESSIBLE_ROUTES,
    }, 200, origin);
}
async function handlePublicAppConfig(request, firestore, origin = null) {
    const url = new URL(request.url);
    const instituteId = url.searchParams.get('instituteId') || undefined;
    const config = await resolveAppConfig(firestore);
    const announcements = firestore
        ? await listActiveAnnouncementsForInstitute(firestore, instituteId)
        : [];
    return jsonResponse({
        success: true,
        config,
        announcements,
    }, 200, origin);
}

// === src/routes/auth-routes.ts ===
async function tryOptionalFirebaseUser(request, env) {
    const authHeader = request.headers.get('Authorization');
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return null;
    }
    const token = authHeader.substring(7).trim();
    if (!token)
        return null;
    try {
        const user = await verifyFirebaseIdToken(token, env.FIREBASE_PROJECT_ID, env);
        return { uid: user.uid, email: user.email };
    }
    catch {
        return null;
    }
}
async function handleSendOtp(request, env, firestore, allowOrigin) {
    const body = await parseJsonBody(request);
    const authUser = await tryOptionalFirebaseUser(request, env);
    const email = (body.email || authUser?.email || '').trim();
    const otpService = new OtpService(env, firestore);
    const result = await otpService.sendOtp({
        email,
        purpose: body.purpose,
        userId: authUser?.uid || null,
    });
    return jsonResponse({ success: true, data: result }, 200, allowOrigin);
}
async function handleVerifyOtp(request, env, firestore, allowOrigin) {
    const body = await parseJsonBody(request);
    const authUser = await tryOptionalFirebaseUser(request, env);
    const email = (body.email || authUser?.email || '').trim();
    const otpService = new OtpService(env, firestore);
    const result = await otpService.verifyOtp({
        email,
        otp: body.otp || '',
        purpose: body.purpose,
        userId: authUser?.uid || null,
    });
    return jsonResponse({ success: true, data: result }, 200, allowOrigin);
}
async function handleLoginNotify(request, env, firestore, allowOrigin) {
    const authHeader = request.headers.get('Authorization');
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
        throw new UnauthorizedError('Missing or malformed Authorization header');
    }
    const token = authHeader.substring(7).trim();
    const user = await verifyFirebaseIdToken(token, env.FIREBASE_PROJECT_ID, env);
    const body = await parseJsonBody(request).catch(() => ({}));
    const email = (user.email || '').trim();
    const ipAddress = request.headers.get('CF-Connecting-IP') || undefined;
    const otpService = new OtpService(env, firestore);
    const result = await otpService.sendLoginNotification({
        email,
        method: body.method,
        deviceInfo: body.deviceInfo,
        ipAddress,
    });
    return jsonResponse({ success: true, data: result }, 200, allowOrigin);
}

// === src/routes/subscription-routes.ts ===
async function authenticateRequest(request, env, clientSuppliedInstituteId) {
    const authHeader = request.headers.get('Authorization');
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
        throw new UnauthorizedError('Missing or malformed Authorization header');
    }
    const token = authHeader.substring(7).trim();
    const user = await verifyFirebaseIdToken(token, env.FIREBASE_PROJECT_ID, env);
    const instituteId = user.uid;
    if (clientSuppliedInstituteId &&
        clientSuppliedInstituteId.trim().length > 0 &&
        clientSuppliedInstituteId.trim() !== instituteId) {
        throw new ForbiddenError('Forbidden: Cross-institute access denied. Institute ID does not match authenticated user');
    }
    // Apply subscription rate limiting using verified UID
    await applySubscriptionRateLimit(env, user.uid);
    return { user, instituteId };
}
async function applySubscriptionRateLimit(env, userUid) {
    const rateLimit = createRateLimiter(env, 'subscription');
    const result = await rateLimit(new Request('http://internal'), () => `uid:${userUid}`);
    if (!result.allowed) {
        throw new ForbiddenError(`Rate limit exceeded. Retry after ${result.retryAfter} seconds.`);
    }
}
async function assertInstituteOperational(firestore, instituteId) {
    const inst = await firestore
        .getDocument(`institutes/${instituteId}`)
        .catch(() => null);
    const accStatus = (inst?.accountStatus || 'active').toLowerCase();
    if (accStatus === 'suspended' || accStatus === 'archived') {
        throw new ForbiddenError(`Institute account is ${accStatus}. Operational actions are blocked.`);
    }
}
async function handleSubscriptionStatus(request, env, firestore, origin = null) {
    const url = new URL(request.url);
    const queryInstId = url.searchParams.get('instituteId') || undefined;
    const appVersion = url.searchParams.get('appVersion') || request.headers.get('X-App-Version');
    const { instituteId } = await authenticateRequest(request, env, queryInstId);
    const service = new SubscriptionService(firestore, env);
    const status = await service.getSubscriptionStatus(instituteId, appVersion);
    return jsonResponse({ success: true, data: status }, 200, origin);
}
async function handleStartTrial(request, env, firestore, origin = null) {
    const body = await parseJsonBody(request);
    const { user, instituteId } = await authenticateRequest(request, env, body.instituteId);
    await assertInstituteOperational(firestore, instituteId);
    const trialService = new TrialService(firestore);
    const result = await trialService.startAutomaticTrial(instituteId, user.uid, typeof user.email === 'string' ? user.email : undefined);
    return jsonResponse({ success: true, data: result }, 200, origin);
}
async function handleRefreshSubscription(request, env, firestore, origin = null) {
    const url = new URL(request.url);
    const queryInstId = url.searchParams.get('instituteId') || undefined;
    const appVersion = url.searchParams.get('appVersion') || request.headers.get('X-App-Version');
    const { instituteId } = await authenticateRequest(request, env, queryInstId);
    const service = new SubscriptionService(firestore, env);
    const status = await service.getSubscriptionStatus(instituteId, appVersion);
    return jsonResponse({ success: true, refreshed: true, data: status }, 200, origin);
}
async function handleBackupQuotaStatus(request, env, firestore, origin = null) {
    const url = new URL(request.url);
    const queryInstId = url.searchParams.get('instituteId') || undefined;
    const { instituteId } = await authenticateRequest(request, env, queryInstId);
    const quotaService = new BackupQuotaService(firestore, env);
    const quota = await quotaService.getQuotaStatus(instituteId);
    return jsonResponse({ success: true, data: quota }, 200, origin);
}
async function handleBackupAuthorize(request, env, firestore, origin = null) {
    const body = await parseJsonBody(request);
    const { instituteId } = await authenticateRequest(request, env, body.instituteId);
    await assertInstituteOperational(firestore, instituteId);
    const operation = assertRequiredString(body.operation, 'operation').toLowerCase();
    const requestId = assertRequiredString(body.requestId ?? request.headers.get('idempotency-key'), 'requestId');
    const quotaService = new BackupQuotaService(firestore, env);
    const result = await quotaService.authorizeOperation(instituteId, operation, requestId);
    return jsonResponse({ success: true, data: result }, 200, origin);
}
async function handleCreateOrder(request, env, firestore, origin = null) {
    const body = await parseJsonBody(request);
    const { user, instituteId } = await authenticateRequest(request, env, body.instituteId);
    await assertInstituteOperational(firestore, instituteId);
    const planId = assertRequiredString(body.planId, 'planId');
    const isAnnual = Boolean(body.isAnnual);
    const paymentService = new PaymentService(env, firestore);
    const orderResult = await paymentService.createOrder(instituteId, planId, user.uid, isAnnual);
    return jsonResponse({ ...orderResult, data: orderResult }, 200, origin);
}
async function handleVerifyPayment(request, env, firestore, origin = null) {
    const body = await parseJsonBody(request);
    const { user, instituteId } = await authenticateRequest(request, env, body.instituteId);
    const planId = assertRequiredString(body.planId, 'planId');
    const paymentId = assertRequiredString(body.paymentId, 'paymentId');
    const orderId = assertRequiredString(body.orderId, 'orderId');
    const signature = assertRequiredString(body.signature, 'signature');
    const idempotencyKey = body.idempotencyKey;
    const paymentService = new PaymentService(env, firestore);
    const verifyResult = await paymentService.verifyPayment({
        instituteId,
        planId,
        paymentId,
        orderId,
        signature,
        userUid: user.uid,
        idempotencyKey,
    });
    return jsonResponse({ success: verifyResult.success, data: verifyResult }, 200, origin);
}
async function handleRazorpayWebhook(request, env, firestore, origin = null) {
    const signatureHeader = request.headers.get('X-Razorpay-Signature') ||
        request.headers.get('x-razorpay-signature');
    const rawBody = await request.text();
    const paymentService = new PaymentService(env, firestore);
    const result = await paymentService.processWebhook(rawBody, signatureHeader);
    return jsonResponse({ success: true, data: result }, 200, origin);
}

// === src/routes/admin-routes.ts ===
/**
 * Extracts and normalizes Bearer token from Authorization header.
 * Handles case-insensitive "Bearer" prefix and trims whitespace.
 */
function extractBearerToken(authHeader) {
    if (!authHeader)
        return null;
    const parts = authHeader.trim().split(/\s+/);
    if (parts.length !== 2)
        return null;
    if (parts[0].toLowerCase() !== 'bearer')
        return null;
    return parts[1].trim();
}
async function authenticateAdmin(request, env, firestore) {
    const authHeader = request.headers.get('Authorization');
    const apiKeyHeader = request.headers.get('X-Admin-Api-Key');
    // 1. Constant-time Server-to-Server Authentication via ADMIN_API_KEY
    if (env.ADMIN_API_KEY && env.ADMIN_API_KEY.trim().length > 0) {
        const expectedKey = env.ADMIN_API_KEY.trim();
        const serverAdminUid = env.ADMIN_ID || env.ADMIN_UID || env.ADMIN_BOOTSTRAP_UID || 'node_admin_server';
        if (apiKeyHeader && timingSafeEqualStrings(apiKeyHeader.trim(), expectedKey)) {
            // Apply admin rate limiting for API key auth
            await applyAdminRateLimit(env, serverAdminUid);
            return { uid: serverAdminUid, role: 'admin' };
        }
        // Normalize Bearer auth header: case-insensitive "Bearer" prefix, trim spaces
        const bearerToken = extractBearerToken(authHeader);
        if (bearerToken && timingSafeEqualStrings(bearerToken, expectedKey)) {
            await applyAdminRateLimit(env, serverAdminUid);
            return { uid: serverAdminUid, role: 'admin' };
        }
    }
    // 2. Firebase ID Token Verification + revocation + admin role check
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
        throw new UnauthorizedError('Missing or malformed Authorization header');
    }
    const token = authHeader.substring(7).trim();
    const user = await verifyFirebaseIdToken(token, env.FIREBASE_PROJECT_ID, env);
    await verifyAdminUser(user.uid, env, firestore);
    // Apply admin rate limiting using verified UID
    await applyAdminRateLimit(env, user.uid);
    return user;
}
async function applyAdminRateLimit(env, adminUid) {
    const rateLimit = createRateLimiter(env, 'admin');
    const result = await rateLimit(new Request('http://internal'), () => `uid:${adminUid}`);
    if (!result.allowed) {
        throw new ForbiddenError(`Rate limit exceeded. Retry after ${result.retryAfter} seconds.`);
    }
}
async function withAdminIdempotency(request, bodyKey, firestore, adminUid, metadata, origin, action) {
    const idempotencyKey = (typeof bodyKey === 'string' ? bodyKey : undefined) ||
        request.headers.get('idempotency-key') ||
        undefined;
    if (idempotencyKey && idempotencyKey.trim().length > 0) {
        const trimmedKey = idempotencyKey.trim();
        const cacheKey = `admin_idempotency/${adminUid}_${trimmedKey}`;
        const cached = await firestore.getDocument(cacheKey);
        if (cached?.result) {
            return jsonResponse({ success: true, data: cached.result, idempotentReplay: true }, 200, origin);
        }
        const result = await action();
        const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(); // 24-hour TTL
        await firestore.setDocument(cacheKey, {
            adminUid,
            idempotencyKey: trimmedKey,
            ...metadata,
            result,
            createdAt: new Date().toISOString(),
            expiresAt,
        });
        return jsonResponse({ success: true, data: result }, 200, origin);
    }
    const result = await action();
    return jsonResponse({ success: true, data: result }, 200, origin);
}
async function handleAdminAnalytics(request, env, firestore, origin = null) {
    await authenticateAdmin(request, env, firestore);
    const analytics = new AnalyticsService(firestore);
    const data = await analytics.getOverview();
    return jsonResponse({ success: true, data }, 200, origin);
}
async function handleAdminInstitutes(request, env, firestore, origin = null) {
    await authenticateAdmin(request, env, firestore);
    const url = new URL(request.url);
    const search = url.searchParams.get('search') || undefined;
    const adminService = new AdminService(firestore);
    const data = await adminService.listInstitutes(search);
    return jsonResponse({ success: true, count: data.length, data }, 200, origin);
}
async function handleAdminSubscriptions(request, env, firestore, origin = null) {
    await authenticateAdmin(request, env, firestore);
    const url = new URL(request.url);
    const status = url.searchParams.get('status') || undefined;
    const adminService = new AdminService(firestore);
    const data = await adminService.listSubscriptions(status);
    return jsonResponse({ success: true, count: data.length, data }, 200, origin);
}
async function handleAdminSubscriptionDetails(request, subscriptionId, env, firestore, origin = null) {
    await authenticateAdmin(request, env, firestore);
    const adminService = new AdminService(firestore);
    const data = await adminService.getSubscription(subscriptionId);
    return jsonResponse({ success: true, data }, 200, origin);
}
async function handleAdminGrantTrial(request, env, firestore, origin = null) {
    const body = await parseJsonBody(request);
    const admin = await authenticateAdmin(request, env, firestore);
    const instituteId = assertRequiredString(body.instituteId, 'instituteId');
    const durationDays = assertRequiredNumber(body.durationDays, 'durationDays', 0.01);
    const reason = assertRequiredString(body.reason, 'reason');
    return withAdminIdempotency(request, body.idempotencyKey, firestore, admin.uid, { instituteId }, origin, () => new TrialService(firestore).grantAdminTrial(instituteId, durationDays, reason, admin.uid));
}
async function handleAdminActivateSubscription(request, env, firestore, origin = null) {
    const body = await parseJsonBody(request);
    const admin = await authenticateAdmin(request, env, firestore);
    const instituteId = assertRequiredString(body.instituteId, 'instituteId');
    const planTier = assertRequiredString(body.planTier ?? body.planId, 'planTier');
    const durationDaysOverride = typeof body.durationDays === 'number' && body.durationDays > 0
        ? body.durationDays
        : undefined;
    const durationMonths = durationDaysOverride !== undefined
        ? 1
        : assertRequiredNumber(body.durationMonths ?? 12, 'durationMonths', 1);
    const reason = typeof body.reason === 'string' && body.reason.trim().length > 0
        ? body.reason.trim()
        : 'Admin plan activation';
    return withAdminIdempotency(request, body.idempotencyKey, firestore, admin.uid, { instituteId, planTier }, origin, () => new AdminService(firestore).activateSubscription(instituteId, planTier, durationMonths, reason, admin.uid, durationDaysOverride));
}
async function handleAdminExtendSubscription(request, env, firestore, origin = null) {
    const body = await parseJsonBody(request);
    const admin = await authenticateAdmin(request, env, firestore);
    const subscriptionId = assertRequiredString(body.subscriptionId, 'subscriptionId');
    const days = assertRequiredNumber(body.days, 'days', 1);
    const reason = assertRequiredString(body.reason, 'reason');
    return withAdminIdempotency(request, body.idempotencyKey, firestore, admin.uid, { subscriptionId }, origin, () => new AdminService(firestore).extendSubscription(subscriptionId, days, reason, admin.uid));
}
async function handleAdminRevokeSubscription(request, env, firestore, origin = null) {
    const body = await parseJsonBody(request);
    const admin = await authenticateAdmin(request, env, firestore);
    const instituteId = assertRequiredString(body.instituteId, 'instituteId');
    const reason = assertRequiredString(body.reason, 'reason');
    return withAdminIdempotency(request, body.idempotencyKey, firestore, admin.uid, { instituteId }, origin, () => new TrialService(firestore).revokeSubscription(instituteId, reason, admin.uid));
}
async function handleAdminAuditLogs(request, env, firestore, origin = null) {
    await authenticateAdmin(request, env, firestore);
    const adminService = new AdminService(firestore);
    const data = await adminService.listAuditLogs();
    return jsonResponse({ success: true, count: data.length, data }, 200, origin);
}
async function handleAdminGetPlans(request, env, firestore, origin = null) {
    await authenticateAdmin(request, env, firestore);
    const catalog = await resolvePlanCatalogDoc(firestore);
    return jsonResponse({
        success: true,
        plans: catalog.plans,
        plansVersion: catalog.plansVersion,
        trialDurationDays: catalog.trialDurationDays,
    }, 200, origin);
}
async function handleAdminCreatePlan(request, env, firestore, origin = null) {
    const admin = await authenticateAdmin(request, env, firestore);
    const body = await parseJsonBody(request);
    if (Array.isArray(body.plans)) {
        const saved = await replaceDynamicPlans(firestore, body.plans, admin.uid);
        return jsonResponse({
            success: true,
            plans: saved.plans,
            plansVersion: saved.plansVersion,
            message: 'Subscription plans updated successfully',
        }, 200, origin);
    }
    const { plan, catalog } = await createDynamicPlan(firestore, body, admin.uid);
    return jsonResponse({
        success: true,
        plan,
        plans: catalog.plans,
        plansVersion: catalog.plansVersion,
        message: `Plan "${plan.name}" created successfully`,
    }, 201, origin);
}
async function handleAdminUpdatePlanById(request, planId, env, firestore, origin = null) {
    const admin = await authenticateAdmin(request, env, firestore);
    const body = await parseJsonBody(request);
    const { plan, catalog } = await updateDynamicPlan(firestore, planId, body, admin.uid);
    return jsonResponse({
        success: true,
        plan,
        plans: catalog.plans,
        plansVersion: catalog.plansVersion,
        message: `Plan "${plan.name}" updated successfully`,
    }, 200, origin);
}
async function handleAdminDuplicatePlan(request, planId, env, firestore, origin = null) {
    const admin = await authenticateAdmin(request, env, firestore);
    const body = await parseJsonBody(request).catch(() => ({}));
    const { plan, catalog } = await duplicateDynamicPlan(firestore, planId, admin.uid, {
        id: typeof body.id === 'string' ? body.id : undefined,
        name: typeof body.name === 'string' ? body.name : undefined,
    });
    return jsonResponse({
        success: true,
        plan,
        plans: catalog.plans,
        plansVersion: catalog.plansVersion,
        message: `Plan duplicated as "${plan.name}"`,
    }, 201, origin);
}
async function handleAdminSetPlanStatus(request, planId, env, firestore, origin = null) {
    const admin = await authenticateAdmin(request, env, firestore);
    const body = await parseJsonBody(request);
    const { plan, catalog } = await setDynamicPlanStatus(firestore, planId, {
        isActive: typeof body.isActive === 'boolean' ? body.isActive : undefined,
        archived: typeof body.archived === 'boolean' ? body.archived : undefined,
    }, admin.uid);
    return jsonResponse({
        success: true,
        plan,
        plans: catalog.plans,
        plansVersion: catalog.plansVersion,
        message: `Plan "${plan.name}" status updated`,
    }, 200, origin);
}
async function handleAdminDeletePlan(request, planId, env, firestore, origin = null) {
    const admin = await authenticateAdmin(request, env, firestore);
    const url = new URL(request.url);
    const archiveOnly = url.searchParams.get('archive') === 'true';
    const { action, catalog } = await deleteOrArchiveDynamicPlan(firestore, planId, admin.uid, {
        archiveOnly,
    });
    return jsonResponse({
        success: true,
        action,
        plans: catalog.plans,
        plansVersion: catalog.plansVersion,
        message: action === 'archived'
            ? 'Plan is referenced by historical subscriptions and was safely archived'
            : 'Plan deleted permanently',
    }, 200, origin);
}
async function handleAdminUpdatePlans(request, env, firestore, origin = null) {
    const admin = await authenticateAdmin(request, env, firestore);
    const body = await parseJsonBody(request);
    if (!body.plans || !Array.isArray(body.plans) || body.plans.length === 0) {
        throw new AppError('Invalid plans configuration: Array of plans is required', 400);
    }
    const catalog = await replaceDynamicPlans(firestore, body.plans, admin.uid);
    return jsonResponse({
        success: true,
        plans: catalog.plans,
        plansVersion: catalog.plansVersion,
        message: 'Subscription plans updated successfully',
    }, 200, origin);
}
async function handleAdminTriggerExpiry(request, env, firestore, origin = null) {
    await authenticateAdmin(request, env, firestore);
    const adminService = new ExpiryService(env, firestore);
    const result = await adminService.processDailyExpirations();
    return jsonResponse({ success: true, result }, 200, origin);
}
async function handleAdminGetFeatures(request, env, firestore, origin = null) {
    await authenticateAdmin(request, env, firestore);
    const features = await resolveFeatureRegistry(firestore);
    return jsonResponse({
        success: true,
        features,
        alwaysAccessibleRoutes: ALWAYS_ACCESSIBLE_ROUTES,
    }, 200, origin);
}
async function handleAdminUpdateFeatures(request, env, firestore, origin = null) {
    const admin = await authenticateAdmin(request, env, firestore);
    const body = await parseJsonBody(request);
    const rawFeatures = body.features;
    if (!rawFeatures || typeof rawFeatures !== 'object' || Array.isArray(rawFeatures)) {
        throw new AppError('Invalid features payload: object map expected', 400);
    }
    const updates = rawFeatures;
    const { features, previousValue, newValue, updatedKeys } = await updateGlobalFeatureOverrides(firestore, updates, admin.uid);
    await firestore.createDocument('', 'audit_logs', {
        action: 'GLOBAL_FEATURES_UPDATED',
        operator: admin.uid,
        target: 'system_config/features',
        updatedKeys,
        previousValue,
        newValue,
        createdAt: nowIso(),
    }, crypto.randomUUID());
    return jsonResponse({
        success: true,
        features,
        message: 'Global feature registry updated successfully',
    }, 200, origin);
}
async function handleAdminDeleteFeatureOverride(request, featureId, env, firestore, origin = null) {
    const admin = await authenticateAdmin(request, env, firestore);
    if (!isKnownFeatureId(featureId)) {
        throw new AppError(`Unknown feature ID: ${featureId}`, 400, 'INVALID_FEATURE_ID');
    }
    const existingDoc = await firestore
        .getDocument('system_config/features')
        .catch(() => null);
    const previousValue = existingDoc?.features?.[featureId] || {};
    const merged = { ...(existingDoc?.features || {}) };
    // Remove the override for this feature (reset to canonical defaults)
    delete merged[featureId];
    await firestore.setDocument('system_config/features', {
        features: merged,
        updatedAt: nowIso(),
        updatedBy: admin.uid,
    });
    await firestore.createDocument('', 'audit_logs', {
        action: 'GLOBAL_FEATURE_OVERRIDE_DELETED',
        operator: admin.uid,
        target: 'system_config/features',
        featureId,
        previousValue,
        newValue: null,
        createdAt: nowIso(),
    }, crypto.randomUUID());
    const features = await resolveFeatureRegistry(firestore);
    return jsonResponse({
        success: true,
        features,
        message: `Feature override for "${featureId}" deleted, reset to defaults`,
    }, 200, origin);
}
async function handleAdminUpdateInstituteRestrictions(request, env, firestore, origin = null) {
    const admin = await authenticateAdmin(request, env, firestore);
    const body = await parseJsonBody(request);
    const instituteId = assertRequiredString(body.instituteId, 'instituteId');
    const rawRestrictions = body.restrictedFeatures;
    if (!rawRestrictions || typeof rawRestrictions !== 'object' || Array.isArray(rawRestrictions)) {
        throw new AppError('Invalid restrictedFeatures payload: object map expected', 400);
    }
    const inst = await firestore.getDocument(`institutes/${instituteId}`);
    if (!inst) {
        throw new AppError(`Institute with ID ${instituteId} not found`, 404);
    }
    const previousRestrictions = inst.restrictedFeatures || {};
    const shouldMerge = body.merge === true;
    const nextRestrictions = {};
    const now = nowIso();
    if (shouldMerge) {
        for (const [pk, pv] of Object.entries(previousRestrictions)) {
            if (pv && typeof pv === 'object' && pv.restricted === true) {
                const prevObj = pv;
                nextRestrictions[pk] = {
                    restricted: true,
                    reason: typeof prevObj.reason === 'string' && prevObj.reason.trim()
                        ? prevObj.reason.trim()
                        : 'Restricted by administrator',
                    ...(typeof prevObj.expiresAt === 'string' && prevObj.expiresAt.trim()
                        ? { expiresAt: prevObj.expiresAt.trim() }
                        : {}),
                    createdBy: typeof prevObj.createdBy === 'string' ? prevObj.createdBy : admin.uid,
                    createdAt: typeof prevObj.createdAt === 'string' ? prevObj.createdAt : now,
                };
            }
        }
    }
    for (const [k, v] of Object.entries(rawRestrictions)) {
        if (!isKnownFeatureId(k)) {
            throw new AppError(`Unknown feature ID in restrictedFeatures: ${k}`, 400, 'INVALID_FEATURE_ID');
        }
        if (v === false || v === null) {
            delete nextRestrictions[k];
            continue; // Explicitly restored
        }
        if (typeof v === 'string') {
            if (!v.trim()) {
                throw new AppError(`Restriction reason is required for feature: ${k}`, 400, 'REASON_REQUIRED');
            }
            nextRestrictions[k] = {
                restricted: true,
                reason: v.trim(),
                createdBy: admin.uid,
                createdAt: now,
            };
        }
        else if (v && typeof v === 'object') {
            const obj = v;
            if (obj.restricted === false) {
                delete nextRestrictions[k];
                continue;
            }
            if (obj.restricted === true) {
                const r = typeof obj.reason === 'string' ? obj.reason.trim() : '';
                if (!r) {
                    throw new AppError(`Restriction reason is required for feature: ${k}`, 400, 'REASON_REQUIRED');
                }
                let expiresAt;
                if (typeof obj.expiresAt === 'string' && obj.expiresAt.trim().length > 0) {
                    const parsed = Date.parse(obj.expiresAt.trim());
                    if (!Number.isFinite(parsed)) {
                        throw new AppError(`Invalid expiresAt date for feature: ${k}`, 400, 'INVALID_DATE');
                    }
                    expiresAt = new Date(parsed).toISOString();
                }
                const prevEntry = (previousRestrictions[k] || {});
                nextRestrictions[k] = {
                    restricted: true,
                    reason: r,
                    ...(expiresAt ? { expiresAt } : {}),
                    createdBy: typeof prevEntry.createdBy === 'string' ? prevEntry.createdBy : admin.uid,
                    createdAt: typeof prevEntry.createdAt === 'string' ? prevEntry.createdAt : now,
                };
            }
        }
        else {
            throw new AppError(`Invalid restriction value for feature ${k}: provide { restricted: true, reason }`, 400, 'INVALID_INPUT');
        }
    }
    await firestore.setDocument(`institutes/${instituteId}`, {
        restrictedFeatures: nextRestrictions,
        updatedAt: nowIso(),
    });
    await firestore.createDocument('', 'audit_logs', {
        action: 'INSTITUTE_RESTRICTIONS_UPDATED',
        targetInstituteId: instituteId,
        operator: admin.uid,
        previousValue: previousRestrictions,
        newValue: nextRestrictions,
        restrictedFeatureIds: Object.keys(nextRestrictions),
        createdAt: nowIso(),
    }, crypto.randomUUID());
    return jsonResponse({
        success: true,
        instituteId,
        restrictedFeatures: nextRestrictions,
    }, 200, origin);
}
async function handleAdminCreateInstitute(request, env, firestore, origin = null) {
    const admin = await authenticateAdmin(request, env, firestore);
    const body = await parseJsonBody(request);
    const id = assertRequiredString(body.id, 'id');
    const name = assertRequiredString(body.name, 'name');
    const email = assertRequiredString(body.email, 'email');
    const phone = typeof body.phone === 'string' ? body.phone : '';
    const service = new AdminService(firestore);
    const institute = await service.createInstitute({ id, name, email, phone }, admin.uid);
    return jsonResponse({ success: true, institute }, 200, origin);
}
async function handleAdminUpdateInstitute(request, instituteId, env, firestore, origin = null) {
    const admin = await authenticateAdmin(request, env, firestore);
    const body = await parseJsonBody(request);
    const service = new AdminService(firestore);
    const result = await service.updateInstituteProfile(instituteId, {
        ...(typeof body.name === 'string' ? { name: body.name } : {}),
        ...(typeof body.email === 'string' ? { email: body.email } : {}),
        ...(typeof body.phone === 'string' ? { phone: body.phone } : {}),
    }, admin.uid);
    return jsonResponse({ success: true, data: result }, 200, origin);
}
async function handleAdminInstituteLifecycle(request, targetStatus, env, firestore, origin = null) {
    const admin = await authenticateAdmin(request, env, firestore);
    const body = await parseJsonBody(request);
    const instituteId = assertRequiredString(body.instituteId, 'instituteId');
    const reason = typeof body.reason === 'string' ? body.reason : '';
    const service = new AdminService(firestore);
    const result = await service.setInstituteLifecycleStatus(instituteId, targetStatus, reason, admin.uid);
    return jsonResponse({ success: true, data: result }, 200, origin);
}
async function handleAdminDeleteInstitute(request, instituteId, env, firestore, origin = null) {
    const admin = await authenticateAdmin(request, env, firestore);
    const body = await parseJsonBody(request);
    const confirmInstituteId = assertRequiredString(body.confirmInstituteId, 'confirmInstituteId');
    const reason = assertRequiredString(body.reason, 'reason');
    const service = new AdminService(firestore);
    const result = await service.deleteInstitutePermanently(instituteId, confirmInstituteId, reason, admin.uid);
    return jsonResponse({ success: true, data: result }, 200, origin);
}
async function handleAdminListPayments(request, env, firestore, origin = null) {
    await authenticateAdmin(request, env, firestore);
    const url = new URL(request.url);
    const instituteId = url.searchParams.get('instituteId') || undefined;
    const service = new AdminService(firestore);
    const data = await service.listPayments(instituteId);
    return jsonResponse({ success: true, count: data.length, data }, 200, origin);
}
async function handleAdminListTrials(request, env, firestore, origin = null) {
    await authenticateAdmin(request, env, firestore);
    const url = new URL(request.url);
    const instituteId = url.searchParams.get('instituteId') || undefined;
    const service = new AdminService(firestore);
    const data = await service.listTrials(instituteId);
    return jsonResponse({ success: true, count: data.length, data }, 200, origin);
}
async function handleAdminCancelSubscription(request, env, firestore, origin = null) {
    const admin = await authenticateAdmin(request, env, firestore);
    const body = await parseJsonBody(request);
    const subscriptionId = assertRequiredString(body.subscriptionId, 'subscriptionId');
    const reason = assertRequiredString(body.reason, 'reason');
    const service = new AdminService(firestore);
    const result = await service.cancelSubscription(subscriptionId, reason, admin.uid);
    return jsonResponse({ success: true, data: result }, 200, origin);
}
async function handleAdminRestoreSubscription(request, env, firestore, origin = null) {
    const admin = await authenticateAdmin(request, env, firestore);
    const body = await parseJsonBody(request);
    const subscriptionId = assertRequiredString(body.subscriptionId, 'subscriptionId');
    const reason = assertRequiredString(body.reason, 'reason');
    const service = new AdminService(firestore);
    const result = await service.restoreSubscription(subscriptionId, reason, admin.uid);
    return jsonResponse({ success: true, data: result }, 200, origin);
}
async function handleAdminRevalidateLicense(request, env, firestore, origin = null) {
    const admin = await authenticateAdmin(request, env, firestore);
    const body = await parseJsonBody(request);
    const instituteId = assertRequiredString(body.instituteId, 'instituteId');
    const reason = assertRequiredString(body.reason, 'reason');
    const subService = new SubscriptionService(firestore, env);
    const status = await subService.getSubscriptionStatus(instituteId);
    await firestore.setDocument(`subscription_audit_logs/log_${Date.now()}_lic`, {
        action: 'ADMIN_LICENSE_REVALIDATED',
        instituteId,
        performedBy: admin.uid,
        oldValue: status.status,
        newValue: `${status.status} (${status.signedLicense.keyId})`,
        reason,
        timestamp: nowIso(),
    });
    return jsonResponse({ success: true, data: status }, 200, origin);
}
async function handleAdminReconcilePayment(request, env, firestore, origin = null) {
    const admin = await authenticateAdmin(request, env, firestore);
    const body = await parseJsonBody(request);
    const targetId = assertRequiredString(body.targetId, 'targetId');
    const note = assertRequiredString(body.note, 'note');
    const service = new AdminService(firestore);
    const result = await service.reconcilePayment(targetId, note, admin.uid);
    return jsonResponse({ success: true, data: result }, 200, origin);
}
async function handleAdminGetAppConfig(request, env, firestore, origin = null) {
    await authenticateAdmin(request, env, firestore);
    const config = await resolveAppConfig(firestore);
    return jsonResponse({ success: true, config }, 200, origin);
}
async function handleAdminUpdateAppConfig(request, env, firestore, origin = null) {
    const admin = await authenticateAdmin(request, env, firestore);
    const body = await parseJsonBody(request);
    const rawConfig = (body.config && typeof body.config === 'object' ? body.config : body);
    const config = await updateAppConfig(firestore, rawConfig, admin.uid);
    return jsonResponse({ success: true, config, message: 'App configuration updated.' }, 200, origin);
}
async function handleAdminListAnnouncements(request, env, firestore, origin = null) {
    await authenticateAdmin(request, env, firestore);
    const announcements = await listAnnouncements(firestore);
    return jsonResponse({ success: true, announcements }, 200, origin);
}
async function handleAdminSaveAnnouncement(request, env, firestore, origin = null) {
    const admin = await authenticateAdmin(request, env, firestore);
    const body = await parseJsonBody(request);
    const announcement = await saveAnnouncement(firestore, body, admin.uid, env);
    const queue = await getAnnouncementQueueStatus(firestore, announcement.id);
    return jsonResponse({ success: true, announcement, queue, message: 'Announcement saved.' }, 200, origin);
}
async function handleAdminProcessAnnouncementQueue(request, announcementId, env, firestore, origin = null) {
    await authenticateAdmin(request, env, firestore);
    const result = await processAnnouncementPushBatch(env, firestore, announcementId);
    return jsonResponse({ success: true, ...result }, 200, origin);
}
async function handleAdminAnnouncementQueueStatus(request, announcementId, env, firestore, origin = null) {
    await authenticateAdmin(request, env, firestore);
    const queue = await getAnnouncementQueueStatus(firestore, announcementId);
    return jsonResponse({ success: true, queue }, 200, origin);
}
async function handleAdminPreviewAnnouncement(request, env, firestore, origin = null) {
    await authenticateAdmin(request, env, firestore);
    const body = await parseJsonBody(request);
    const preview = await previewAnnouncementAudience(firestore, body);
    return jsonResponse({ success: true, ...preview }, 200, origin);
}
async function handleAdminDeleteAnnouncement(request, announcementId, env, firestore, origin = null) {
    const admin = await authenticateAdmin(request, env, firestore);
    const result = await deleteAnnouncement(firestore, announcementId, admin.uid);
    return jsonResponse({ success: true, ...result }, 200, origin);
}

// === src/index.ts ===
export default {
    async fetch(request, env, ctx) {
        // Fail-closed production config validation (runs on every request for defense-in-depth)
        try {
            validateProductionConfig(env);
        }
        catch (err) {
            const error = err instanceof Error ? err : new Error(String(err));
            console.error('[SECURITY_CONFIG_ERROR]', error.message);
            return new Response(JSON.stringify({
                success: false,
                error: {
                    code: 'SECURITY_CONFIG_ERROR',
                    message: error.message,
                },
            }), {
                status: 500,
                headers: { 'Content-Type': 'application/json' },
            });
        }
        const allowedOriginsConfig = env.ALLOWED_ORIGINS || env.PUBLIC_APP_ORIGIN;
        const cors = resolveCorsOrigin(request, allowedOriginsConfig);
        // 1. Handle CORS preflight
        if (request.method === 'OPTIONS') {
            return handleCors(request, allowedOriginsConfig);
        }
        // 2. Reject unauthorized browser origins for state-changing or data requests
        if (request.headers.get('Origin') && !cors.isAllowed) {
            return new Response(JSON.stringify({
                success: false,
                error: {
                    code: 'FORBIDDEN',
                    message: 'CORS origin not allowed by server policy',
                },
            }), {
                status: 403,
                headers: { 'Content-Type': 'application/json' },
            });
        }
        const allowOrigin = cors.allowOriginHeader;
        const url = new URL(request.url);
        const path = url.pathname.replace(/\/+$/, '') || '/';
        const method = request.method.toUpperCase();
        // 3b. Early webhook signature verification for /subscription/webhook (before rate limiting)
        // This ensures invalid signatures are rejected without consuming rate limit quota
        if (path === '/subscription/webhook' && method === 'POST') {
            const signatureHeader = request.headers.get('X-Razorpay-Signature') ||
                request.headers.get('x-razorpay-signature');
            const webhookSecret = env.RAZORPAY_WEBHOOK_SECRET;
            if (!webhookSecret || webhookSecret.trim().length === 0) {
                return errorResponse(new Error('Razorpay webhook secret not configured'), allowOrigin);
            }
            if (!signatureHeader) {
                return errorResponse(new AppError('Missing X-Razorpay-Signature header', 400), allowOrigin);
            }
            const rawBody = await request.text();
            const encoder = new TextEncoder();
            const keyData = encoder.encode(webhookSecret);
            const key = await crypto.subtle.importKey('raw', keyData, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
            const signatureBuffer = await crypto.subtle.sign('HMAC', key, encoder.encode(rawBody));
            if (!verifySignatureConstantTime(signatureBuffer, signatureHeader)) {
                return errorResponse(new AppError('Invalid webhook signature', 400, 'INVALID_WEBHOOK_SIGNATURE'), allowOrigin);
            }
            // Re-create request with consumed body for downstream handler
            request = new Request(request, { body: rawBody });
        }
        // 3. Request Body Size Enforcement (1MB max payload to prevent DoS)
        const MAX_BODY_SIZE = 1024 * 1024;
        const contentLength = request.headers.get('content-length');
        if (contentLength && parseInt(contentLength, 10) > MAX_BODY_SIZE) {
            return new Response(JSON.stringify({
                success: false,
                error: {
                    code: 'PAYLOAD_TOO_LARGE',
                    message: 'Request payload exceeds 1MB limit',
                },
            }), {
                status: 413,
                headers: {
                    'Content-Type': 'application/json',
                    ...(allowOrigin ? { 'Access-Control-Allow-Origin': allowOrigin } : {}),
                },
            });
        }
        // 4. Category-specific rate limiting
        // Note: For authenticated routes (/admin/*, /subscription/*, /backup/*), rate limiting is applied
        // AFTER JWT verification in the respective route handlers using verified UID.
        // Here we only rate limit public/unauthenticated endpoints.
        let rateLimitResult;
        if (path.startsWith('/auth/otp/')) {
            rateLimitResult = await createRateLimiter(env, 'otp')(request, rateLimitKeys.byIp);
        }
        else if (path.startsWith('/auth/')) {
            rateLimitResult = await createRateLimiter(env, 'auth')(request, rateLimitKeys.byIp);
        }
        else if (path === '/subscription/webhook') {
            rateLimitResult = await createRateLimiter(env, 'subscription')(request, rateLimitKeys.byIp);
        }
        else if (path === '/subscription/plans' || path === '/subscription/features') {
            rateLimitResult = await createRateLimiter(env, 'public')(request, rateLimitKeys.byIp);
        }
        else if (path.startsWith('/admin/') || path.startsWith('/subscription/') || path.startsWith('/backup/')) {
            // Skip top-level rate limiting; applied after auth in route handlers
            rateLimitResult = { allowed: true, headers: {}, retryAfter: undefined };
        }
        else {
            rateLimitResult = await createRateLimiter(env, 'public')(request, rateLimitKeys.byIp);
        }
        if (!rateLimitResult.allowed) {
            return new Response(JSON.stringify({
                success: false,
                error: {
                    code: 'RATE_LIMIT_EXCEEDED',
                    message: 'Too many requests. Please try again later.',
                    retryAfter: rateLimitResult.retryAfter,
                },
            }), {
                status: 429,
                headers: {
                    'Content-Type': 'application/json',
                    'Retry-After': (rateLimitResult.retryAfter || 60).toString(),
                    ...rateLimitResult.headers,
                    ...(allowOrigin ? { 'Access-Control-Allow-Origin': allowOrigin } : {}),
                },
            });
        }
        try {
            const firestore = new FirestoreClient(env);
            // Public routes
            if (path === '/health' && method === 'GET') {
                return await handleHealth(firestore, allowOrigin);
            }
            if (path === '/subscription/plans' && method === 'GET') {
                return await handlePlans(firestore, allowOrigin);
            }
            if (path === '/subscription/features' && method === 'GET') {
                return await handleFeatures(firestore, allowOrigin);
            }
            if (path === '/app/config' && method === 'GET') {
                return await handlePublicAppConfig(request, firestore, allowOrigin);
            }
            // Auth OTP & Login Notification routes
            if (path === '/auth/otp/send' && method === 'POST') {
                return await handleSendOtp(request, env, firestore, allowOrigin);
            }
            if (path === '/auth/otp/verify' && method === 'POST') {
                return await handleVerifyOtp(request, env, firestore, allowOrigin);
            }
            if (path === '/auth/login-notify' && method === 'POST') {
                return await handleLoginNotify(request, env, firestore, allowOrigin);
            }
            // Subscription authenticated routes
            if (path === '/subscription/status' && method === 'GET') {
                return await handleSubscriptionStatus(request, env, firestore, allowOrigin);
            }
            if (path === '/subscription/start-trial' && method === 'POST') {
                return await handleStartTrial(request, env, firestore, allowOrigin);
            }
            if (path === '/subscription/refresh' && method === 'POST') {
                return await handleRefreshSubscription(request, env, firestore, allowOrigin);
            }
            if (path === '/subscription/create-order' && method === 'POST') {
                return await handleCreateOrder(request, env, firestore, allowOrigin);
            }
            if (path === '/subscription/verify-payment' && method === 'POST') {
                return await handleVerifyPayment(request, env, firestore, allowOrigin);
            }
            if (path === '/subscription/webhook' && method === 'POST') {
                return await handleRazorpayWebhook(request, env, firestore, allowOrigin);
            }
            // Backup & Restore daily quota routes (authenticated)
            if (path === '/backup/quota' && method === 'GET') {
                return await handleBackupQuotaStatus(request, env, firestore, allowOrigin);
            }
            if (path === '/backup/authorize' && method === 'POST') {
                return await handleBackupAuthorize(request, env, firestore, allowOrigin);
            }
            // Admin redirect
            if (path === '/admin' && method === 'GET') {
                const redirectUrl = env.ADMIN_DASHBOARD_URL && env.ADMIN_DASHBOARD_URL.trim().length > 0
                    ? env.ADMIN_DASHBOARD_URL.trim()
                    : 'http://localhost:3000';
                return Response.redirect(redirectUrl, 302);
            }
            // Admin API routes
            if (path === '/admin/analytics' && method === 'GET') {
                return await handleAdminAnalytics(request, env, firestore, allowOrigin);
            }
            if (path === '/admin/institutes' && method === 'GET') {
                return await handleAdminInstitutes(request, env, firestore, allowOrigin);
            }
            if (path === '/admin/institutes' && method === 'POST') {
                return await handleAdminCreateInstitute(request, env, firestore, allowOrigin);
            }
            if (path === '/admin/institutes/suspend' && method === 'POST') {
                return await handleAdminInstituteLifecycle(request, 'suspended', env, firestore, allowOrigin);
            }
            if (path === '/admin/institutes/reactivate' && method === 'POST') {
                return await handleAdminInstituteLifecycle(request, 'active', env, firestore, allowOrigin);
            }
            if (path === '/admin/institutes/archive' && method === 'POST') {
                return await handleAdminInstituteLifecycle(request, 'archived', env, firestore, allowOrigin);
            }
            if (path === '/admin/institutes/restore' && method === 'POST') {
                return await handleAdminInstituteLifecycle(request, 'active', env, firestore, allowOrigin);
            }
            if (path.startsWith('/admin/institutes/') && path !== '/admin/institutes/restrictions') {
                const instId = decodeURIComponent(path.substring('/admin/institutes/'.length));
                if (instId && !instId.includes('/')) {
                    if (method === 'PUT') {
                        return await handleAdminUpdateInstitute(request, instId, env, firestore, allowOrigin);
                    }
                    if (method === 'DELETE') {
                        return await handleAdminDeleteInstitute(request, instId, env, firestore, allowOrigin);
                    }
                }
            }
            if (path === '/admin/subscriptions' && method === 'GET') {
                return await handleAdminSubscriptions(request, env, firestore, allowOrigin);
            }
            if (path.startsWith('/admin/subscriptions/') && method === 'GET') {
                const id = path.substring('/admin/subscriptions/'.length);
                return await handleAdminSubscriptionDetails(request, id, env, firestore, allowOrigin);
            }
            if (path === '/admin/trials/grant' && method === 'POST') {
                return await handleAdminGrantTrial(request, env, firestore, allowOrigin);
            }
            if (path === '/admin/subscriptions/activate' && method === 'POST') {
                return await handleAdminActivateSubscription(request, env, firestore, allowOrigin);
            }
            if (path === '/admin/subscriptions/extend' && method === 'POST') {
                return await handleAdminExtendSubscription(request, env, firestore, allowOrigin);
            }
            if (path === '/admin/subscriptions/revoke' && method === 'POST') {
                return await handleAdminRevokeSubscription(request, env, firestore, allowOrigin);
            }
            if (path === '/admin/subscriptions/cancel' && method === 'POST') {
                return await handleAdminCancelSubscription(request, env, firestore, allowOrigin);
            }
            if (path === '/admin/subscriptions/restore' && method === 'POST') {
                return await handleAdminRestoreSubscription(request, env, firestore, allowOrigin);
            }
            if (path === '/admin/payments' && method === 'GET') {
                return await handleAdminListPayments(request, env, firestore, allowOrigin);
            }
            if (path === '/admin/payments/reconcile' && method === 'POST') {
                return await handleAdminReconcilePayment(request, env, firestore, allowOrigin);
            }
            if (path === '/admin/trials' && method === 'GET') {
                return await handleAdminListTrials(request, env, firestore, allowOrigin);
            }
            if (path === '/admin/licenses/revalidate' && method === 'POST') {
                return await handleAdminRevalidateLicense(request, env, firestore, allowOrigin);
            }
            if (path === '/admin/app-config' && method === 'GET') {
                return await handleAdminGetAppConfig(request, env, firestore, allowOrigin);
            }
            if (path === '/admin/app-config' && method === 'POST') {
                return await handleAdminUpdateAppConfig(request, env, firestore, allowOrigin);
            }
            if (path === '/admin/announcements' && method === 'GET') {
                return await handleAdminListAnnouncements(request, env, firestore, allowOrigin);
            }
            if (path === '/admin/announcements' && method === 'POST') {
                return await handleAdminSaveAnnouncement(request, env, firestore, allowOrigin);
            }
            if (path === '/admin/announcements/preview' && method === 'POST') {
                return await handleAdminPreviewAnnouncement(request, env, firestore, allowOrigin);
            }
            if (path.startsWith('/admin/announcements/')) {
                const rest = path.substring('/admin/announcements/'.length);
                if (rest.endsWith('/process-queue') && method === 'POST') {
                    const annId = decodeURIComponent(rest.slice(0, -'/process-queue'.length));
                    if (annId && !annId.includes('/')) {
                        return await handleAdminProcessAnnouncementQueue(request, annId, env, firestore, allowOrigin);
                    }
                }
                if (rest.endsWith('/queue-status') && method === 'GET') {
                    const annId = decodeURIComponent(rest.slice(0, -'/queue-status'.length));
                    if (annId && !annId.includes('/')) {
                        return await handleAdminAnnouncementQueueStatus(request, annId, env, firestore, allowOrigin);
                    }
                }
                const annId = decodeURIComponent(rest);
                if (method === 'DELETE' && annId && !annId.includes('/')) {
                    return await handleAdminDeleteAnnouncement(request, annId, env, firestore, allowOrigin);
                }
            }
            if (path === '/admin/plans' && method === 'GET') {
                return await handleAdminGetPlans(request, env, firestore, allowOrigin);
            }
            if (path === '/admin/plans' && method === 'POST') {
                return await handleAdminCreatePlan(request, env, firestore, allowOrigin);
            }
            if (path === '/admin/plans' && method === 'PUT') {
                return await handleAdminUpdatePlans(request, env, firestore, allowOrigin);
            }
            if (path.startsWith('/admin/plans/')) {
                const rest = path.substring('/admin/plans/'.length);
                if (rest.endsWith('/duplicate') && method === 'POST') {
                    const planId = decodeURIComponent(rest.slice(0, -'/duplicate'.length));
                    return await handleAdminDuplicatePlan(request, planId, env, firestore, allowOrigin);
                }
                if (rest.endsWith('/status') && method === 'PATCH') {
                    const planId = decodeURIComponent(rest.slice(0, -'/status'.length));
                    return await handleAdminSetPlanStatus(request, planId, env, firestore, allowOrigin);
                }
                const planId = decodeURIComponent(rest);
                if (planId && !planId.includes('/')) {
                    if (method === 'PUT') {
                        return await handleAdminUpdatePlanById(request, planId, env, firestore, allowOrigin);
                    }
                    if (method === 'DELETE') {
                        return await handleAdminDeletePlan(request, planId, env, firestore, allowOrigin);
                    }
                }
            }
            if (path === '/admin/audit-logs' && method === 'GET') {
                return await handleAdminAuditLogs(request, env, firestore, allowOrigin);
            }
            if (path === '/admin/cron/trigger-expiry' && method === 'POST') {
                return await handleAdminTriggerExpiry(request, env, firestore, allowOrigin);
            }
            if (path === '/admin/features' && method === 'GET') {
                return await handleAdminGetFeatures(request, env, firestore, allowOrigin);
            }
            if (path === '/admin/features' && method === 'POST') {
                return await handleAdminUpdateFeatures(request, env, firestore, allowOrigin);
            }
            if (path.startsWith('/admin/features/') && method === 'DELETE') {
                const featureId = decodeURIComponent(path.substring('/admin/features/'.length));
                if (featureId && !featureId.includes('/')) {
                    return await handleAdminDeleteFeatureOverride(request, featureId, env, firestore, allowOrigin);
                }
            }
            if (path === '/admin/institutes/restrictions' && method === 'POST') {
                return await handleAdminUpdateInstituteRestrictions(request, env, firestore, allowOrigin);
            }
            // Not found
            return new Response(JSON.stringify({
                success: false,
                error: {
                    code: 'NOT_FOUND',
                    message: `Route ${method} ${path} not found on ryubreed-subscription-api`,
                },
            }), {
                status: 404,
                headers: {
                    'Content-Type': 'application/json',
                    ...(allowOrigin ? { 'Access-Control-Allow-Origin': allowOrigin } : {}),
                },
            });
        }
        catch (err) {
            return errorResponse(err, allowOrigin);
        }
    },
    async scheduled(event, env, ctx) {
        console.log(`[Cron Trigger] Hourly subscription expiry & reminder run started at ${new Date().toISOString()}`);
        const firestore = new FirestoreClient(env);
        const expiryService = new ExpiryService(env, firestore);
        ctx.waitUntil(expiryService
            .processDailyExpirations()
            .then((result) => {
            console.log(`[Cron Trigger] Complete. Processed: ${result.processed}, Expired: ${result.expired}, Notifications Sent: ${result.notificationsSent}`);
        })
            .catch((err) => {
            console.error('[Cron Trigger Error] Failed hourly processing:', err);
        }));
        ctx.waitUntil(processDueAnnouncements(env, firestore)
            .then((result) => {
            console.log(`[Cron Trigger] Announcements complete. Processed: ${result.processed}, Published: ${result.published}, Pushed: ${result.pushed}, Failed: ${result.failed}, Expired: ${result.expired}`);
        })
            .catch((err) => {
            console.error('[Cron Trigger Error] Failed announcement processing:', err);
        }));
    },
};
export { SubscriptionService, TrialService, BackupQuotaService, PaymentService, ExpiryService, AdminService, AnalyticsService, FirestoreClient, SUBSCRIPTION_PLANS, SCREEN_KEYS, FEATURE_KEYS, CANONICAL_FEATURES, isKnownFeatureId, resolveEffectiveEntitlements, updateGlobalFeatureOverrides, handleAdminUpdateFeatures, handleAdminUpdateInstituteRestrictions, handleAdminRevalidateLicense, resolveAppConfig, updateAppConfig, enqueueAnnouncementPush, getAnnouncementQueueStatus, listAnnouncements, listActiveAnnouncementsForInstitute, previewAnnouncementAudience, processAnnouncementPushBatch, processDueAnnouncements, saveAnnouncement, deleteAnnouncement, PUSH_BATCH_SIZE, normalizePlanDef, sanitizePlanPayload, createDynamicPlan, updateDynamicPlan, setDynamicPlanStatus, deleteOrArchiveDynamicPlan, DEFAULT_TRIAL_DAYS, timingSafeEqualBytes, timingSafeEqualStrings, hexToBytes, verifySignatureConstantTime, rateLimitKeys, EmailService, buildOtpEmailTemplate, buildLoginNotificationTemplate, sanitizeHeaderValue, dotStuffSmtpBody, OtpService, OTP_EXPIRY_MS, OTP_RATE_LIMIT_WINDOW_MS, OTP_MAX_ATTEMPTS, generateNumericOtp, hashOtp, validateProductionConfig, resolveMatchedInstitutesPaginated, resolveInstituteFcmTokens, signLicensePayload, verifySignedLicenseEnvelope, createRateLimiter, withAdminIdempotency, AnnouncementTargetTypeValues, };
