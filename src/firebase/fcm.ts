import { Env } from '../config';
import { getGoogleOAuthToken } from './oauth';

export interface FcmNotificationPayload {
  token: string;
  title: string;
  body: string;
  data?: Record<string, string>;
  /** Android notification channel. Defaults to the subscription alert channel. */
  channelId?: string;
  imageUrl?: string;
  sound?: string;
  clickAction?: string;
  priority?: 'high' | 'normal';
}

export interface FcmSendResult {
  token: string;
  success: boolean;
  error?: string;
  statusCode?: number;
  permanentFailure?: boolean;
  retryable?: boolean;
}

function buildFcmMessage(payload: FcmNotificationPayload) {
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

export async function sendFcmNotification(
  env: Env,
  payload: FcmNotificationPayload
): Promise<boolean> {
  const result = await sendFcmNotificationDetailed(env, payload);
  return result.success;
}

export async function sendFcmNotificationDetailed(
  env: Env,
  payload: FcmNotificationPayload
): Promise<FcmSendResult> {
  if (!payload.token || payload.token.trim().length === 0) {
    return { token: payload.token || '', success: false, error: 'EMPTY_TOKEN', permanentFailure: true };
  }

  if (
    String(env.ENVIRONMENT || '').toLowerCase() !== 'production' &&
    (env.DISABLE_EXTERNAL_FCM === '1' || Boolean(String(env.FIRESTORE_EMULATOR_HOST || '').trim()))
  ) {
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
      const permanentFailure =
        res.status === 404 ||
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
  } catch (err) {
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
export async function sendFcmNotifications(
  env: Env,
  tokens: string[],
  notification: Omit<FcmNotificationPayload, 'token'>,
  concurrency = 6
): Promise<{ sent: number; failed: number; results: FcmSendResult[] }> {
  const uniqueTokens = Array.from(new Set(tokens.map((t) => String(t || '').trim()).filter(Boolean)));
  const results: FcmSendResult[] = [];
  const safeConcurrency = Math.max(1, Math.min(concurrency, 20));

  for (let i = 0; i < uniqueTokens.length; i += safeConcurrency) {
    const batch = uniqueTokens.slice(i, i + safeConcurrency);
    const batchResults = await Promise.all(
      batch.map((token) => sendFcmNotificationDetailed(env, { ...notification, token }))
    );
    results.push(...batchResults);
  }

  const sent = results.filter((r) => r.success).length;
  return { sent, failed: results.length - sent, results };
}
