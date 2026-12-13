import { Env } from '../config';

export interface SignedLicenseEnvelope {
  payloadB64: string;
  sigAlg: 'Ed25519';
  signature: string;
  keyId: string;
  issuedAt: string;
  publicKeyB64?: string;
}

const ED25519_PKCS8_PREFIX = new Uint8Array([
  0x30, 0x2e, 0x02, 0x01, 0x00, 0x30, 0x05, 0x06,
  0x03, 0x2b, 0x65, 0x70, 0x04, 0x22, 0x04, 0x20,
]);

const ED25519_SPKI_PREFIX = new Uint8Array([
  0x30, 0x2a, 0x30, 0x05, 0x06, 0x03, 0x2b, 0x65,
  0x70, 0x03, 0x21, 0x00,
]);

export function toBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function fromBase64Url(b64u: string): Uint8Array {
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

function decodePemOrBase64(raw: string): Uint8Array {
  const cleaned = raw
    .trim()
    .replace(/^["']+|["']+$/g, '')
    .replace(/-----BEGIN [^-]+-----/g, '')
    .replace(/-----END [^-]+-----/g, '')
    .replace(/\\n/g, '')
    .replace(/[^A-Za-z0-9+/_-]/g, '');
  return fromBase64Url(cleaned.replace(/\+/g, '-').replace(/\//g, '_'));
}

function resolveSigningSeedSource(env?: Env): string {
  // Only used in test/dev environments where LICENSE_SIGNING_PRIVATE_KEY is not configured.
  // In production, LICENSE_SIGNING_PRIVATE_KEY is REQUIRED and this function is never called.
  const secret =
    env?.LICENSE_SIGNING_SECRET?.trim() ||
    env?.ADMIN_API_KEY?.trim() ||
    env?.FIREBASE_PRIVATE_KEY?.slice(0, 64)?.trim();
  if (secret && secret.length >= 12) {
    return secret;
  }
  return `ryubreed-license-signing-${env?.FIREBASE_PROJECT_ID || 'local'}`;
}

async function resolveEd25519SigningKey(env?: Env): Promise<{
  privateKey: CryptoKey;
  publicKeyB64?: string;
  keyId: string;
}> {
  const configuredKeyId = env?.LICENSE_SIGNING_KEY_ID?.trim() || 'ed25519-v1';
  const configuredPriv = env?.LICENSE_SIGNING_PRIVATE_KEY?.trim();
  const isProduction = env?.ENVIRONMENT === 'production';

  if (configuredPriv) {
    const rawBytes = decodePemOrBase64(configuredPriv);
    const pkcs8Bytes =
      rawBytes.length === 32
        ? (() => {
            const buf = new Uint8Array(48);
            buf.set(ED25519_PKCS8_PREFIX, 0);
            buf.set(rawBytes, 16);
            return buf;
          })()
        : rawBytes;
    const privateKey = await crypto.subtle.importKey(
      'pkcs8',
      pkcs8Bytes,
      'Ed25519',
      false, // extractable: false for production keys
      ['sign']
    );
    return { privateKey, keyId: configuredKeyId };
  }

  const isTestOrDevEnv =
    !env ||
    env.ENVIRONMENT === 'test' ||
    env.ENVIRONMENT === 'development' ||
    env.FIREBASE_PROJECT_ID === 'test-project-id';

  if (!isTestOrDevEnv) {
    throw new Error(
      'SECURITY_CONFIG_ERROR: LICENSE_SIGNING_PRIVATE_KEY is required in production. Set LICENSE_SIGNING_PRIVATE_KEY (Ed25519 PKCS#8) in environment secrets.'
    );
  }

  // Deterministic Ed25519 key derivation strictly for local/test environments
  const seedHash = await crypto.subtle.digest(
    'SHA-256',
    new TextEncoder().encode(resolveSigningSeedSource(env))
  );
  const pkcs8 = new Uint8Array(48);
  pkcs8.set(ED25519_PKCS8_PREFIX, 0);
  pkcs8.set(new Uint8Array(seedHash), 16);

  const privateKey = await crypto.subtle.importKey(
    'pkcs8',
    pkcs8,
    'Ed25519',
    true, // extractable: true ONLY for test/dev derived keys
    ['sign']
  );

  // Derive corresponding 32-byte raw public key via JWK export (available on extractable keys)
  let publicKeyB64: string | undefined;
  try {
    const jwk = (await crypto.subtle.exportKey('jwk', privateKey)) as JsonWebKey;
    if (jwk.x) {
      publicKeyB64 = jwk.x;
    }
  } catch {
    // Some runtimes may not support JWK export; omit optional publicKeyB64
  }

  return { privateKey, publicKeyB64, keyId: 'ed25519-dev-v1' };
}

export async function signLicensePayload(
  payload: Record<string, unknown>,
  env?: Env
): Promise<SignedLicenseEnvelope> {
  const json = JSON.stringify(payload);
  const encoder = new TextEncoder();
  const payloadB64 = toBase64Url(encoder.encode(json));

  const { privateKey, publicKeyB64, keyId } = await resolveEd25519SigningKey(env);
  const sigBuffer = await crypto.subtle.sign(
    'Ed25519',
    privateKey,
    encoder.encode(payloadB64)
  );

  return {
    payloadB64,
    sigAlg: 'Ed25519',
    signature: toBase64Url(new Uint8Array(sigBuffer)),
    keyId,
    issuedAt: new Date().toISOString(),
    ...(publicKeyB64 ? { publicKeyB64 } : {}),
  };
}

export async function verifySignedLicenseEnvelope(
  envelope: SignedLicenseEnvelope,
  env?: Env,
  explicitPublicKeyB64?: string
): Promise<Record<string, unknown> | null> {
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
    if (rawPub.length !== 32) return null;
    const spki = new Uint8Array(44);
    spki.set(ED25519_SPKI_PREFIX, 0);
    spki.set(rawPub, 12);

    const publicKey = await crypto.subtle.importKey(
      'spki',
      spki,
      'Ed25519',
      false,
      ['verify']
    );

    const sigBytes = fromBase64Url(envelope.signature);
    const ok = await crypto.subtle.verify(
      'Ed25519',
      publicKey,
      sigBytes,
      new TextEncoder().encode(envelope.payloadB64)
    );
    if (!ok) return null;

    const raw = new TextDecoder().decode(fromBase64Url(envelope.payloadB64));
    return JSON.parse(raw) as Record<string, unknown>;
  } catch {
    return null;
  }
}
