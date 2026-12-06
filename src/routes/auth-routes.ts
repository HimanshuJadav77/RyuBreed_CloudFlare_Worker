import { Env } from '../config';
import { FirestoreClient } from '../firebase/firestore';
import { verifyFirebaseIdToken } from '../auth/firebase-token';
import { OtpService } from '../auth/otp-service';
import { UnauthorizedError } from '../utils/errors';
import { jsonResponse } from '../utils/response';
import { parseJsonBody } from '../utils/validation';

async function tryOptionalFirebaseUser(request: Request, env: Env): Promise<{ uid: string; email?: string } | null> {
  const authHeader = request.headers.get('Authorization');
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return null;
  }
  const token = authHeader.substring(7).trim();
  if (!token) return null;
  try {
    const user = await verifyFirebaseIdToken(token, env.FIREBASE_PROJECT_ID, env);
    return { uid: user.uid, email: user.email };
  } catch {
    return null;
  }
}

export async function handleSendOtp(
  request: Request,
  env: Env,
  firestore: FirestoreClient,
  allowOrigin: string | null
): Promise<Response> {
  const body = await parseJsonBody<{ email?: string; purpose?: string }>(request);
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

export async function handleVerifyOtp(
  request: Request,
  env: Env,
  firestore: FirestoreClient,
  allowOrigin: string | null
): Promise<Response> {
  const body = await parseJsonBody<{ email?: string; otp?: string; purpose?: string }>(request);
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

export async function handleLoginNotify(
  request: Request,
  env: Env,
  firestore: FirestoreClient,
  allowOrigin: string | null
): Promise<Response> {
  const authHeader = request.headers.get('Authorization');
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    throw new UnauthorizedError('Missing or malformed Authorization header');
  }
  const token = authHeader.substring(7).trim();
  const user = await verifyFirebaseIdToken(token, env.FIREBASE_PROJECT_ID, env);

  const body = await parseJsonBody<{ method?: string; deviceInfo?: string }>(request).catch(
    () => ({} as { method?: string; deviceInfo?: string })
  );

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

