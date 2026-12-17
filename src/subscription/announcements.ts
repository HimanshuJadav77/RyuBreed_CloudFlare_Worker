import { Env } from '../config';
import { FirestoreClient } from '../firebase/firestore';
import { FcmNotificationPayload, sendFcmNotifications } from '../firebase/fcm';
import { AppError, NotFoundError } from '../utils/errors';
import { nowIso } from '../utils/dates';

export interface PaginatedResult<T> {
  items: T[];
  nextCursor?: string;
  hasMore: boolean;
}

export type AnnouncementType = 'announcement' | 'maintenance' | 'subscription_reminder';
export type AnnouncementPriority = 'low' | 'normal' | 'high';
export const AnnouncementTargetType = {
  all: 'all',
  selected: 'selected',
  plan: 'plan',
  trial: 'trial',
  active: 'active',
  expired_or_revoked: 'expired_or_revoked',
  expiring_soon: 'expiring_soon',
} as const;

export type AnnouncementTargetType =
  | 'all'
  | 'selected'
  | 'plan'
  | 'trial'
  | 'active'
  | 'expired_or_revoked'
  | 'expiring_soon';

export const AnnouncementTargetTypeValues = [
  'all',
  'selected',
  'plan',
  'trial',
  'active',
  'expired_or_revoked',
  'expiring_soon',
] as const;
export type AnnouncementStatus = 'draft' | 'scheduled' | 'published' | 'expired' | 'cancelled';
export type AnnouncementDeliveryChannel = 'in_app' | 'fcm' | 'both';
export type AnnouncementPushStatus =
  | 'not_requested'
  | 'pending'
  | 'sending'
  | 'sent'
  | 'partial'
  | 'failed'
  | 'skipped';

export interface SystemAnnouncement {
  id: string;
  title: string;
  message: string;
  type: AnnouncementType;
  priority: AnnouncementPriority;
  targetType: AnnouncementTargetType;
  targetInstituteIds: string[];
  targetPlanIds: string[];
  status: AnnouncementStatus;
  isActive: boolean;
  dismissible: boolean;
  startsAt: string | null;
  endsAt: string | null;
  deliveryChannel: AnnouncementDeliveryChannel;
  expiringWithinDays: number;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
  publishedAt?: string | null;
  pushStatus: AnnouncementPushStatus;
  pushSentAt: string | null;
  pushRecipients: number;
  pushDeviceCount: number;
  pushDelivered: number;
  pushFailed: number;
  lastPushError: string | null;
}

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
const MAX_PUSH_RECIPIENTS = 500;

function sanitizeText(raw: string): string {
  return raw.replace(/[<>]/g, '').trim();
}

function normalizeTargetType(raw: unknown): AnnouncementTargetType {
  const str = typeof raw === 'string' ? raw.trim() : 'all';
  return VALID_TARGET_TYPES.has(str) ? (str as AnnouncementTargetType) : 'all';
}

function normalizeDeliveryChannel(
  raw: unknown,
  fallback: AnnouncementDeliveryChannel = 'in_app'
): AnnouncementDeliveryChannel {
  const str = typeof raw === 'string' ? raw.trim() : '';
  return VALID_DELIVERY_CHANNELS.has(str) ? (str as AnnouncementDeliveryChannel) : fallback;
}

function normalizeExpiringWithinDays(raw: unknown, fallback = DEFAULT_EXPIRING_WITHIN_DAYS): number {
  if (raw === null || raw === undefined || raw === '') return fallback;
  const parsed = Number(raw);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.max(1, Math.min(90, Math.round(parsed)));
}

function includesPush(channel: AnnouncementDeliveryChannel): boolean {
  return channel === 'fcm' || channel === 'both';
}

interface InstituteTargetContext {
  instituteId: string;
  planId: string;
  subscriptionStatus: string;
  expiresAt: string | null;
  ownerUid: string | null;
}

interface MatchedInstitute extends InstituteTargetContext {
  name: string;
  preloadedTokens?: string[];
}

function resolveInstituteTargetContext(
  inst: Record<string, unknown>,
  sub: Record<string, unknown> | null
): InstituteTargetContext {
  const instituteId = String(inst.instituteId || inst._id || inst.id || '').trim();
  const planId = String(
    sub?.planId || sub?.planTier || inst.planTier || inst.planId || 'free'
  )
    .trim()
    .toLowerCase();
  const subscriptionStatus = String(
    sub?.status || inst.licenseStatus || inst.subscriptionStatus || 'unsubscribed'
  )
    .trim()
    .toLowerCase();
  const expiresAtRaw =
    sub?.endAt ||
    sub?.validUntil ||
    inst.trialEndsAt ||
    inst.subscriptionEndsAt ||
    inst.subscriptionExpiresAt ||
    inst.validUntil ||
    inst.licenseValidUntil ||
    null;
  const expiresAt =
    typeof expiresAtRaw === 'string' && Number.isFinite(Date.parse(expiresAtRaw))
      ? new Date(expiresAtRaw).toISOString()
      : null;
  const ownerUidRaw = inst.ownerUid || inst.uid || inst.adminUid || inst.createdBy || null;
  const ownerUid = typeof ownerUidRaw === 'string' && ownerUidRaw.trim() ? ownerUidRaw.trim() : null;
  return { instituteId, planId, subscriptionStatus, expiresAt, ownerUid };
}

function matchesTargetContext(
  targetType: AnnouncementTargetType,
  targetInstituteIds: string[],
  targetPlanIds: string[],
  ctx: InstituteTargetContext,
  expiringWithinDays = DEFAULT_EXPIRING_WITHIN_DAYS,
  nowMs = Date.now()
): boolean {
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
      return (
        ctx.subscriptionStatus === 'expired' ||
        ctx.subscriptionStatus === 'cancelled' ||
        ctx.subscriptionStatus === 'revoked'
      );
    case 'expiring_soon': {
      if (ctx.subscriptionStatus !== 'active' && ctx.subscriptionStatus !== 'trial') return false;
      if (!ctx.expiresAt) return false;
      const expiresMs = Date.parse(ctx.expiresAt);
      if (!Number.isFinite(expiresMs) || expiresMs <= nowMs) return false;
      const daysLeft = Math.ceil((expiresMs - nowMs) / (24 * 60 * 60 * 1000));
      return daysLeft <= expiringWithinDays;
    }
    default:
      return false;
  }
}

function normalizeAnnouncement(r: Record<string, unknown>, nowMs = Date.now()): SystemAnnouncement {
  const endsAt = typeof r.endsAt === 'string' ? r.endsAt : null;
  const rawStatus = (typeof r.status === 'string' ? r.status : 'draft') as AnnouncementStatus;
  const isExpired =
    endsAt &&
    Number.isFinite(Date.parse(endsAt)) &&
    Date.parse(endsAt) <= nowMs &&
    (rawStatus === 'published' || rawStatus === 'scheduled');

  return {
    id: String(r.id || r._id || ''),
    title: String(r.title || ''),
    message: String(r.message || ''),
    type: (VALID_TYPES.has(String(r.type)) ? r.type : 'announcement') as AnnouncementType,
    priority: (VALID_PRIORITIES.has(String(r.priority)) ? r.priority : 'normal') as AnnouncementPriority,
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
    pushStatus: (
      ['not_requested', 'pending', 'sending', 'sent', 'partial', 'failed', 'skipped'].includes(
        String(r.pushStatus)
      )
        ? r.pushStatus
        : 'not_requested'
    ) as AnnouncementPushStatus,
    pushSentAt: typeof r.pushSentAt === 'string' ? r.pushSentAt : null,
    pushRecipients: Number(r.pushRecipients) || 0,
    pushDeviceCount: Number(r.pushDeviceCount) || 0,
    pushDelivered: Number(r.pushDelivered) || 0,
    pushFailed: Number(r.pushFailed) || 0,
    lastPushError: typeof r.lastPushError === 'string' ? r.lastPushError : null,
  };
}

export async function listAnnouncements(
  firestore: FirestoreClient,
  limit = 100
): Promise<SystemAnnouncement[]> {
  const rows = await firestore.runQuery('system_announcements', [], limit).catch(() => []);
  const nowMs = Date.now();
  return rows.map((r) => normalizeAnnouncement(r, nowMs));
}

async function resolveSubscriptionForInstitute(
  firestore: FirestoreClient,
  instituteId: string,
  inst: Record<string, unknown> | null
): Promise<Record<string, unknown> | null> {
  const activeSubId = inst?.activeSubscriptionId ? String(inst.activeSubscriptionId) : '';
  if (activeSubId) {
    const sub = await firestore
      .getDocument<Record<string, unknown>>(`subscriptions/${activeSubId}`)
      .catch(() => null);
    if (sub) return sub;
  }
  const subs = await firestore
    .runQuery('subscriptions', [{ field: 'instituteId', op: 'EQUAL', value: instituteId }], 5)
    .catch(() => []);
  return subs[0] || null;
}

async function resolveMatchedInstitutes(
  firestore: FirestoreClient,
  targetType: AnnouncementTargetType,
  targetInstituteIds: string[],
  targetPlanIds: string[],
  expiringWithinDays: number,
  preloaded?: {
    institutes: Record<string, unknown>[];
    subscriptions: Record<string, unknown>[];
  }
): Promise<MatchedInstitute[]> {
  const nowMs = Date.now();

  if (targetType === 'selected') {
    const matched: MatchedInstitute[] = [];
    for (const rawId of targetInstituteIds) {
      const instituteId = String(rawId || '').trim();
      if (!instituteId) continue;
      const inst = await firestore
        .getDocument<Record<string, unknown>>(`institutes/${instituteId}`)
        .catch(() => null);
      if (!inst) continue;
      const sub = await resolveSubscriptionForInstitute(firestore, instituteId, inst);
      const ctx = resolveInstituteTargetContext({ ...inst, instituteId }, sub);
      if (matchesTargetContext(targetType, targetInstituteIds, targetPlanIds, ctx, expiringWithinDays, nowMs)) {
        const instTokens = new Set<string>();
        collectTokens(inst, instTokens);
        matched.push({ ...ctx, name: String(inst.name || instituteId), preloadedTokens: Array.from(instTokens) } as MatchedInstitute);
      }
    }
    return matched;
  }

  const [institutes, subscriptions] = preloaded
    ? [preloaded.institutes, preloaded.subscriptions]
    : await Promise.all([
        firestore.runQuery('institutes', [], 1000).catch(() => []),
        firestore.runQuery('subscriptions', [], 1000).catch(() => []),
      ]);

  const subById = new Map<string, Record<string, unknown>>();
  const subByInst = new Map<string, Record<string, unknown>>();
  for (const s of subscriptions) {
    const sid = String(s.id || s._id || '');
    if (sid) subById.set(sid, s);
    const iid = String(s.instituteId || '');
    if (iid && !subByInst.has(iid)) subByInst.set(iid, s);
  }

  const matched: MatchedInstitute[] = [];
  for (const inst of institutes) {
    const iid = String(inst.instituteId || inst._id || inst.id || '').trim();
    if (!iid) continue;
    const activeSubId = inst.activeSubscriptionId ? String(inst.activeSubscriptionId) : '';
    const sub = (activeSubId ? subById.get(activeSubId) : null) || subByInst.get(iid) || null;
    const ctx = resolveInstituteTargetContext(inst, sub);
    if (matchesTargetContext(targetType, targetInstituteIds, targetPlanIds, ctx, expiringWithinDays, nowMs)) {
      const instTokens = new Set<string>();
      collectTokens(inst, instTokens);
      matched.push({ ...ctx, name: String(inst.name || iid), preloadedTokens: Array.from(instTokens) } as MatchedInstitute);
    }
  }
  return matched;
}

export async function listActiveAnnouncementsForInstitute(
  firestore: FirestoreClient,
  instituteId?: string
): Promise<SystemAnnouncement[]> {
  const all = await listAnnouncements(firestore, 100);
  const nowMs = Date.now();

  let targetCtx: InstituteTargetContext = {
    instituteId: instituteId || '',
    planId: 'free',
    subscriptionStatus: 'unsubscribed',
    expiresAt: null,
    ownerUid: null,
  };

  const needsSubscriptionContext = all.some(
    (a) =>
      a.targetType === 'plan' ||
      a.targetType === 'trial' ||
      a.targetType === 'active' ||
      a.targetType === 'expired_or_revoked' ||
      a.targetType === 'expiring_soon'
  );

  if (instituteId && needsSubscriptionContext) {
    const inst = await firestore
      .getDocument<Record<string, unknown>>(`institutes/${instituteId}`)
      .catch(() => null);
    const sub = await resolveSubscriptionForInstitute(firestore, instituteId, inst);
    targetCtx = resolveInstituteTargetContext(inst || { instituteId }, sub);
  }

  return all.filter((a) => {
    if (!a.isActive) return false;
    if (a.status === 'cancelled' || a.status === 'expired' || a.status === 'draft') {
      return false;
    }
    // FCM-only announcements are delivered as Android push, not in the in-app feed.
    if (a.deliveryChannel === 'fcm') return false;
    if (a.startsAt && Number.isFinite(Date.parse(a.startsAt)) && Date.parse(a.startsAt) > nowMs) {
      return false;
    }
    if (a.endsAt && Number.isFinite(Date.parse(a.endsAt)) && Date.parse(a.endsAt) <= nowMs) {
      return false;
    }
    if (a.targetType === 'all') return true;
    if (!instituteId) return false;
    return matchesTargetContext(
      a.targetType,
      a.targetInstituteIds,
      a.targetPlanIds,
      targetCtx,
      a.expiringWithinDays,
      nowMs
    );
  });
}

export async function previewAnnouncementAudience(
  firestore: FirestoreClient,
  input: Record<string, unknown>
): Promise<{
  targetType: AnnouncementTargetType;
  deliveryChannel: AnnouncementDeliveryChannel;
  expiringWithinDays: number;
  estimatedCount: number;
  matchedInstituteIds: string[];
  matchedInstituteNames: string[];
  totalEvaluated: number;
}> {
  const targetType = normalizeTargetType(input.targetType);
  const deliveryChannel = normalizeDeliveryChannel(input.deliveryChannel, 'in_app');
  const expiringWithinDays = normalizeExpiringWithinDays(input.expiringWithinDays);
  const targetInstituteIds = Array.isArray(input.targetInstituteIds)
    ? Array.from(new Set(input.targetInstituteIds.map((x) => String(x).trim()).filter(Boolean)))
    : [];
  const targetPlanIds = Array.isArray(input.targetPlanIds)
    ? Array.from(new Set(input.targetPlanIds.map((x) => String(x).trim()).filter(Boolean)))
    : [];

  const [institutes, subscriptions] = await Promise.all([
    firestore.runQuery('institutes', [], 1000).catch(() => []),
    firestore.runQuery('subscriptions', [], 1000).catch(() => []),
  ]);

  const matched = await resolveMatchedInstitutes(
    firestore,
    targetType,
    targetInstituteIds,
    targetPlanIds,
    expiringWithinDays,
    { institutes, subscriptions }
  );

  return {
    targetType,
    deliveryChannel,
    expiringWithinDays,
    estimatedCount: matched.length,
    matchedInstituteIds: matched.slice(0, 50).map((m) => m.instituteId),
    matchedInstituteNames: matched.slice(0, 50).map((m) => m.name),
    totalEvaluated: institutes.length,
  };
}

function collectTokens(source: Record<string, unknown> | null, tokens: Set<string>) {
  if (!source) return;
  for (const key of ['fcmToken', 'fcm_token', 'deviceToken', 'pushToken', 'token']) {
    const value = source[key];
    if (typeof value === 'string' && value.trim()) tokens.add(value.trim());
  }
  for (const key of ['fcmTokens', 'deviceTokens', 'pushTokens', 'tokens']) {
    const value = source[key];
    if (Array.isArray(value)) {
      for (const item of value) {
        if (typeof item === 'string' && item.trim()) tokens.add(item.trim());
        else if (item && typeof item === 'object') {
          const nested = (item as Record<string, unknown>).token || (item as Record<string, unknown>).fcmToken;
          if (typeof nested === 'string' && nested.trim()) tokens.add(nested.trim());
        }
      }
    }
  }
}

export async function resolveInstituteFcmTokens(
  firestore: FirestoreClient,
  ctx: InstituteTargetContext & { preloadedTokens?: string[] },
  options: {
    skipPerInstituteFallback?: boolean;
    preloadedDenormMap?: Map<string, string[]>;
    preloadedUserMap?: Map<string, string[]>;
  } = {}
): Promise<string[]> {
  const tokens = new Set<string>();

  if (Array.isArray(ctx.preloadedTokens)) {
    for (const t of ctx.preloadedTokens) {
      if (typeof t === 'string' && t.trim()) tokens.add(t.trim());
    }
  }

  const denormFromBatch = options.preloadedDenormMap?.get(ctx.instituteId);
  if (denormFromBatch?.length) {
    for (const t of denormFromBatch) tokens.add(t);
  }
  const userOwnerId = ctx.ownerUid || ctx.instituteId;
  const userFromBatch = options.preloadedUserMap?.get(userOwnerId);
  if (userFromBatch?.length) {
    for (const t of userFromBatch) tokens.add(t);
  }

  if (options.skipPerInstituteFallback) {
    return Array.from(tokens);
  }

  // 1. Try denormalized institute_fcm_tokens lookup first (fast path)
  const denormalizedTokens = await firestore
    .getDocument<{ tokens?: string[] }>(`institutes/${ctx.instituteId}/fcm_tokens`)
    .catch(() => null);
  
  if (denormalizedTokens?.tokens?.length) {
    for (const token of denormalizedTokens.tokens) {
      if (typeof token === 'string' && token.trim()) tokens.add(token.trim());
    }
    // If we have tokens from denormalized store, also fetch owner user tokens as supplement
    const ownerUid = ctx.ownerUid;
    if (ownerUid) {
      const userDoc = await firestore
        .getDocument<Record<string, unknown>>(`users/${ownerUid}`)
        .catch(() => null);
      collectTokens(userDoc, tokens);
    }
    return Array.from(tokens);
  }

  // 2. Fallback to legacy paths (settings/fcm, settings/notifications, institute doc, user doc)
  const [settingsFcm, settingsNotifications, instDoc] = await Promise.all([
    firestore
      .getDocument<Record<string, unknown>>(`institutes/${ctx.instituteId}/settings/fcm`)
      .catch(() => null),
    firestore
      .getDocument<Record<string, unknown>>(`institutes/${ctx.instituteId}/settings/notifications`)
      .catch(() => null),
    firestore
      .getDocument<Record<string, unknown>>(`institutes/${ctx.instituteId}`)
      .catch(() => null),
  ]);

  collectTokens(settingsFcm, tokens);
  collectTokens(settingsNotifications, tokens);
  collectTokens(instDoc, tokens);

  const ownerUid =
    ctx.ownerUid ||
    (instDoc && typeof instDoc.ownerUid === 'string' ? instDoc.ownerUid : null);
  if (ownerUid) {
    const userDoc = await firestore
      .getDocument<Record<string, unknown>>(`users/${ownerUid}`)
      .catch(() => null);
    collectTokens(userDoc, tokens);
  }

  return Array.from(tokens);
}

/**
 * Paginated/resumable recipient resolution for large audiences.
 * Returns a cursor for resuming and hasMore flag for continuation.
 */
export async function resolveMatchedInstitutesPaginated(
  firestore: FirestoreClient,
  targetType: AnnouncementTargetType,
  targetInstituteIds: string[],
  targetPlanIds: string[],
  expiringWithinDays: number,
  options: { cursor?: string; limit?: number } = {}
): Promise<PaginatedResult<MatchedInstitute>> {
  const { cursor, limit = 500 } = options;
  const nowMs = Date.now();

  // For 'selected' target type, we can paginate through the provided institute IDs
  if (targetType === 'selected') {
    const startIndex = cursor ? parseInt(cursor, 10) : 0;
    const endIndex = Math.min(startIndex + limit, targetInstituteIds.length);
    const matched: MatchedInstitute[] = [];

    for (let i = startIndex; i < endIndex; i++) {
      const instituteId = String(targetInstituteIds[i] || '').trim();
      if (!instituteId) continue;
      const inst = await firestore
        .getDocument<Record<string, unknown>>(`institutes/${instituteId}`)
        .catch(() => null);
      if (!inst) continue;
      const sub = await resolveSubscriptionForInstitute(firestore, instituteId, inst);
      const ctx = resolveInstituteTargetContext({ ...inst, instituteId }, sub);
      if (matchesTargetContext(targetType, targetInstituteIds, targetPlanIds, ctx, expiringWithinDays, nowMs)) {
        const instTokens = new Set<string>();
        collectTokens(inst, instTokens);
        matched.push({ ...ctx, name: String(inst.name || instituteId), preloadedTokens: Array.from(instTokens) } as MatchedInstitute);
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

  const subById = new Map<string, Record<string, unknown>>();
  const subByInst = new Map<string, Record<string, unknown>>();
  for (const s of subscriptions) {
    const sid = String(s.id || s._id || '');
    if (sid) subById.set(sid, s);
    const iid = String(s.instituteId || '');
    if (iid && !subByInst.has(iid)) subByInst.set(iid, s);
  }

  const startIndex = cursor ? parseInt(cursor, 10) : 0;
  const endIndex = Math.min(startIndex + limit, institutes.length);
  const matched: MatchedInstitute[] = [];

  for (let i = startIndex; i < endIndex; i++) {
    const inst = institutes[i];
    const iid = String(inst.instituteId || inst._id || inst.id || '').trim();
    if (!iid) continue;
    const activeSubId = inst.activeSubscriptionId ? String(inst.activeSubscriptionId) : '';
    const sub = (activeSubId ? subById.get(activeSubId) : null) || subByInst.get(iid) || null;
    const ctx = resolveInstituteTargetContext(inst, sub);
    if (matchesTargetContext(targetType, targetInstituteIds, targetPlanIds, ctx, expiringWithinDays, nowMs)) {
      const instTokens = new Set<string>();
      collectTokens(inst, instTokens);
      matched.push({ ...ctx, name: String(inst.name || iid), preloadedTokens: Array.from(instTokens) } as MatchedInstitute);
    }
  }

  return {
    items: matched,
    nextCursor: endIndex < institutes.length ? String(endIndex) : undefined,
    hasMore: endIndex < institutes.length,
  };
}

export interface AnnouncementPushResult {
  pushStatus: AnnouncementPushStatus;
  pushSentAt: string | null;
  pushRecipients: number;
  pushDeviceCount: number;
  pushDelivered: number;
  pushFailed: number;
  lastPushError: string | null;
}

export interface AnnouncementPushDeps {
  send?: (env: Env, payload: FcmNotificationPayload) => Promise<boolean>;
}

export interface ProcessingLock {
  lockKey: string;
  acquiredAt: string;
  expiresAt: string;
}

const PROCESSING_LOCK_TTL_MS = 5 * 60 * 1000; // 5 minutes

async function acquireProcessingLock(
  firestore: FirestoreClient,
  announcementId: string
): Promise<boolean> {
  const lockKey = `announcement_push_lock/${announcementId}`;
  const now = Date.now();
  const lockDoc = await firestore.getDocument<ProcessingLock>(lockKey).catch(() => null);
  
  if (lockDoc) {
    const expiresAt = Date.parse(lockDoc.expiresAt);
    if (Number.isFinite(expiresAt) && expiresAt > now) {
      // Lock is still valid, another process is handling this
      return false;
    }
    // Lock expired, we can take it
  }
  
  const newLock: ProcessingLock = {
    lockKey,
    acquiredAt: new Date(now).toISOString(),
    expiresAt: new Date(now + PROCESSING_LOCK_TTL_MS).toISOString(),
  };
  
  await firestore.setDocument(lockKey, newLock as unknown as Record<string, unknown>).catch(() => false);
  return true;
}

async function releaseProcessingLock(
  firestore: FirestoreClient,
  announcementId: string
): Promise<void> {
  const lockKey = `announcement_push_lock/${announcementId}`;
  await firestore.setDocument(lockKey, { lockKey, acquiredAt: '', expiresAt: '' } as unknown as Record<string, unknown>).catch(() => undefined);
}

async function dispatchAnnouncementPush(
  env: Env,
  firestore: FirestoreClient,
  announcement: SystemAnnouncement,
  deps: AnnouncementPushDeps = {}
): Promise<SystemAnnouncement> {
  // Idempotency: acquire processing lock to prevent duplicate concurrent processing
  const lockAcquired = await acquireProcessingLock(firestore, announcement.id);
  if (!lockAcquired) {
    // Another process is already handling this announcement
    return { ...announcement, pushStatus: 'pending' as AnnouncementPushStatus };
  }

  const startedAt = nowIso();
  await firestore
    .setDocument(`system_announcements/${announcement.id}`, {
      pushStatus: 'sending',
      lastPushAttemptAt: startedAt,
      updatedAt: announcement.updatedAt || startedAt,
    })
    .catch(() => undefined);

  const matched = await resolveMatchedInstitutes(
    firestore,
    announcement.targetType,
    announcement.targetInstituteIds,
    announcement.targetPlanIds,
    announcement.expiringWithinDays
  );

  const recipientBatch = matched.slice(0, MAX_PUSH_RECIPIENTS);
  let tokenOptions: {
    skipPerInstituteFallback?: boolean;
    preloadedDenormMap?: Map<string, string[]>;
    preloadedUserMap?: Map<string, string[]>;
  } = {};

  if (recipientBatch.length > 5) {
    const [denormDocs, userDocs] = await Promise.all([
      firestore.runQuery('fcm_tokens', [], 1000).catch(() => []),
      firestore.runQuery('users', [], 1000).catch(() => []),
    ]);
    const preloadedDenormMap = new Map<string, string[]>();
    for (const d of denormDocs) {
      const id = String(d.instituteId || d._id || d.id || '').trim();
      if (!id) continue;
      const set = new Set<string>();
      collectTokens(d, set);
      if (set.size > 0) preloadedDenormMap.set(id, Array.from(set));
    }
    const preloadedUserMap = new Map<string, string[]>();
    for (const u of userDocs) {
      const id = String(u.uid || u._id || u.id || '').trim();
      if (!id) continue;
      const set = new Set<string>();
      collectTokens(u, set);
      if (set.size > 0) preloadedUserMap.set(id, Array.from(set));
    }
    tokenOptions = {
      skipPerInstituteFallback: true,
      preloadedDenormMap,
      preloadedUserMap,
    };
  }

  const tokenGroups = await Promise.all(
    recipientBatch.map(async (ctx) => resolveInstituteFcmTokens(firestore, ctx, tokenOptions))
  );

  // When bulk preloading skipped per-institute fallback, check settings/fcm for any
  // matched institute that had no token on the institute/user/fcm_tokens docs.
  if (tokenOptions.skipPerInstituteFallback) {
    const missingIndices: number[] = [];
    for (let i = 0; i < recipientBatch.length; i++) {
      if (tokenGroups[i].length === 0) missingIndices.push(i);
    }
    const cappedMissing = missingIndices.slice(0, 25);
    if (cappedMissing.length > 0) {
      await Promise.all(
        cappedMissing.map(async (idx) => {
          const ctx = recipientBatch[idx];
          const [settingsFcm, settingsNotif] = await Promise.all([
            firestore
              .getDocument<Record<string, unknown>>(`institutes/${ctx.instituteId}/settings/fcm`)
              .catch(() => null),
            firestore
              .getDocument<Record<string, unknown>>(`institutes/${ctx.instituteId}/settings/notifications`)
              .catch(() => null),
          ]);
          const fallbackSet = new Set<string>();
          collectTokens(settingsFcm, fallbackSet);
          collectTokens(settingsNotif, fallbackSet);
          if (fallbackSet.size > 0) {
            tokenGroups[idx] = Array.from(fallbackSet);
          }
        })
      );
    }
  }

  const tokens = Array.from(new Set(tokenGroups.flat()));

  let result: AnnouncementPushResult;
  if (matched.length === 0) {
    result = {
      pushStatus: 'skipped',
      pushSentAt: null,
      pushRecipients: 0,
      pushDeviceCount: 0,
      pushDelivered: 0,
      pushFailed: 0,
      lastPushError: 'No institutes matched this audience.',
    };
  } else if (tokens.length === 0) {
    result = {
      pushStatus: 'skipped',
      pushSentAt: null,
      pushRecipients: matched.length,
      pushDeviceCount: 0,
      pushDelivered: 0,
      pushFailed: 0,
      lastPushError: 'No FCM device tokens registered for the matched institutes.',
    };
  } else {
    const payload = {
      title: announcement.title,
      body: announcement.message,
      channelId: 'subscription_alerts',
      priority: announcement.priority === 'high' ? ('high' as const) : ('normal' as const),
      clickAction: 'FLUTTER_NOTIFICATION_CLICK',
      data: {
        type: 'announcement',
        announcementId: announcement.id,
        announcementType: announcement.type,
        priority: announcement.priority,
        targetType: announcement.targetType,
        deliveryChannel: announcement.deliveryChannel,
        startsAt: announcement.startsAt || '',
        endsAt: announcement.endsAt || '',
      },
    };

    // Always use concurrent sendFcmNotifications (bounded concurrency) for production
    // deps.send is only for testing and should also be concurrent in practice
    let sent = 0;
    let failed = 0;
    if (deps.send) {
      // For testing: use provided send function but run concurrently
      const results = await Promise.allSettled(
        tokens.map((token) => deps.send!(env, { ...payload, token }))
      );
      sent = results.filter((r) => r.status === 'fulfilled' && r.value === true).length;
      failed = tokens.length - sent;
    } else {
      const batch = await sendFcmNotifications(env, tokens, payload);
      sent = batch.sent;
      failed = batch.failed;
    }

    result = {
      pushStatus: sent > 0 ? (failed > 0 ? 'partial' : 'sent') : 'failed',
      pushSentAt: sent > 0 ? nowIso() : null,
      pushRecipients: matched.length,
      pushDeviceCount: tokens.length,
      pushDelivered: sent,
      pushFailed: failed,
      lastPushError:
        failed > 0
          ? `${failed} of ${tokens.length} device push deliveries failed.`
          : null,
    };
  }

  await firestore
    .setDocument(`system_announcements/${announcement.id}`, {
      ...result,
      updatedAt: announcement.updatedAt || startedAt,
    })
    .catch(() => undefined);

  await firestore
    .setDocument(`subscription_audit_logs/log_${Date.now()}_annpush`, {
      action:
        result.pushStatus === 'sent' || result.pushStatus === 'partial'
          ? 'ANNOUNCEMENT_PUSH_SENT'
          : 'ANNOUNCEMENT_PUSH_FAILED',
      targetId: announcement.id,
      performedBy: announcement.createdBy || 'system',
      oldValue: announcement.pushStatus,
      newValue: result.pushStatus,
      reason: `${announcement.title} (${result.pushDelivered}/${result.pushDeviceCount} devices)`,
      timestamp: nowIso(),
    })
    .catch(() => undefined);

  // Release processing lock
  await releaseProcessingLock(firestore, announcement.id);

  return { ...announcement, ...result };
}

function isDue(startsAt: string | null, nowMs = Date.now()): boolean {
  if (!startsAt) return true;
  const parsed = Date.parse(startsAt);
  return !Number.isFinite(parsed) || parsed <= nowMs;
}

export async function saveAnnouncement(
  firestore: FirestoreClient,
  input: Record<string, unknown>,
  adminUid: string,
  env?: Env | null,
  deps: AnnouncementPushDeps = {}
): Promise<SystemAnnouncement> {
  const rawTitle = typeof input.title === 'string' ? sanitizeText(input.title) : '';
  const rawMessage = typeof input.message === 'string' ? sanitizeText(input.message) : '';
  if (!rawTitle || rawTitle.length > 140) {
    throw new AppError('Announcement title is required (1–140 chars)', 400, 'INVALID_INPUT');
  }
  if (!rawMessage || rawMessage.length > 1000) {
    throw new AppError('Announcement message is required (1–1000 chars)', 400, 'INVALID_INPUT');
  }

  const type = (typeof input.type === 'string' ? input.type.trim() : 'announcement') as AnnouncementType;
  if (!VALID_TYPES.has(type)) {
    throw new AppError('Invalid announcement type', 400, 'INVALID_INPUT');
  }
  const priority = (typeof input.priority === 'string' ? input.priority.trim() : 'normal') as AnnouncementPriority;
  if (!VALID_PRIORITIES.has(priority)) {
    throw new AppError('Invalid announcement priority', 400, 'INVALID_INPUT');
  }
  let status = (typeof input.status === 'string' ? input.status.trim() : 'draft') as AnnouncementStatus;
  if (!VALID_STATUSES.has(status)) {
    throw new AppError('Invalid announcement status', 400, 'INVALID_INPUT');
  }

  const rawTargetType = typeof input.targetType === 'string' ? input.targetType.trim() : 'all';
  if (!VALID_TARGET_TYPES.has(rawTargetType)) {
    throw new AppError('Invalid targetType', 400, 'INVALID_TARGET');
  }
  const targetType = rawTargetType as AnnouncementTargetType;

  const targetInstituteIds = Array.isArray(input.targetInstituteIds)
    ? Array.from(new Set(input.targetInstituteIds.map((x) => String(x).trim()).filter(Boolean)))
    : [];
  const targetPlanIds = Array.isArray(input.targetPlanIds)
    ? Array.from(new Set(input.targetPlanIds.map((x) => String(x).trim()).filter(Boolean)))
    : [];

  if (targetType === 'selected' && targetInstituteIds.length === 0) {
    throw new AppError('Select at least one target institute when targetType is selected', 400, 'INVALID_TARGET');
  }
  if (targetType === 'plan' && targetPlanIds.length === 0) {
    throw new AppError('Select at least one plan ID when targetType is plan', 400, 'INVALID_TARGET');
  }

  const startsAt =
    typeof input.startsAt === 'string' && input.startsAt.trim()
      ? new Date(input.startsAt.trim()).toISOString()
      : null;
  const endsAt =
    typeof input.endsAt === 'string' && input.endsAt.trim()
      ? new Date(input.endsAt.trim()).toISOString()
      : null;

  if (startsAt && endsAt && Date.parse(endsAt) <= Date.parse(startsAt)) {
    throw new AppError('endsAt must be after startsAt', 400, 'INVALID_DATE_RANGE');
  }
  if (status === 'scheduled' && !startsAt) {
    throw new AppError('startsAt is required for scheduled announcements', 400, 'INVALID_DATE_RANGE');
  }

  const id =
    typeof input.id === 'string' && input.id.trim().length > 0
      ? input.id.trim()
      : `ann_${Date.now()}`;
  const existing = await firestore.getDocument<SystemAnnouncement>(`system_announcements/${id}`).catch(() => null);
  if (typeof input.id === 'string' && input.id.trim().length > 0 && !existing) {
    throw new NotFoundError(`Announcement ${id} not found`);
  }

  const isActive = input.isActive !== false;
  const dismissible = input.dismissible !== false;
  const deliveryChannel = normalizeDeliveryChannel(
    input.deliveryChannel,
    existing?.deliveryChannel || 'in_app'
  );
  const expiringWithinDays = normalizeExpiringWithinDays(
    input.expiringWithinDays,
    existing?.expiringWithinDays || DEFAULT_EXPIRING_WITHIN_DAYS
  );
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
  let pushStatus: AnnouncementPushStatus = existing?.pushStatus || 'not_requested';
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
  } else if (!pushRequested || !pushable) {
    pushStatus = 'not_requested';
    pushSentAt = null;
    pushRecipients = 0;
    pushDeviceCount = 0;
    pushDelivered = 0;
    pushFailed = 0;
    lastPushError = null;
  } else if (pushDue) {
    if (existing?.pushStatus !== 'sent' && existing?.pushStatus !== 'partial') {
      pushStatus = 'pending';
    }
  } else {
    pushStatus = 'pending';
  }

  const record: SystemAnnouncement = {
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
    publishedAt:
      status === 'published'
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

  await firestore.setDocument(`system_announcements/${id}`, record as unknown as Record<string, unknown>);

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
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      const failure = {
        pushStatus: 'failed' as AnnouncementPushStatus,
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
export async function processDueAnnouncements(
  env: Env,
  firestore: FirestoreClient,
  deps: AnnouncementPushDeps = {}
): Promise<{ processed: number; published: number; pushed: number; failed: number; expired: number }> {
  const announcements = await listAnnouncements(firestore, 1000);
  const nowMs = Date.now();
  let processed = 0;
  let published = 0;
  let pushed = 0;
  let failed = 0;
  let expired = 0;

  for (const ann of announcements) {
    processed++;
    if (ann.status === 'draft' || ann.status === 'cancelled' || ann.status === 'expired') continue;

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
    if (!isDue(ann.startsAt, nowMs)) continue;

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
    const shouldPush =
      current.isActive &&
      includesPush(current.deliveryChannel) &&
      (current.pushStatus === 'pending' || current.pushStatus === 'sending');
    if (shouldPush) {
      try {
        const result = await dispatchAnnouncementPush(env, firestore, current, deps);
        // Count as pushed if sent or partial (some delivered)
        if (result.pushStatus === 'sent' || result.pushStatus === 'partial') pushed++;
        else failed++;
      } catch (err) {
        console.error('Announcement push processing failed:', err);
        failed++;
      }
    }
  }

  return { processed, published, pushed, failed, expired };
}

export async function deleteAnnouncement(
  firestore: FirestoreClient,
  id: string,
  adminUid: string
): Promise<{ deleted: true; id: string }> {
  const existing = await firestore
    .getDocument<SystemAnnouncement>(`system_announcements/${id}`)
    .catch(() => null);
  if (!existing) {
    throw new NotFoundError(`Announcement ${id} not found`);
  }
  const now = nowIso();
  if (typeof (firestore as unknown as { commitBatchWrites?: unknown }).commitBatchWrites === 'function') {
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
  } else {
    await firestore.setDocument(`system_announcements/${id}`, {
      ...existing,
      status: 'cancelled',
      isActive: false,
      updatedAt: now,
    } as unknown as Record<string, unknown>);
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
