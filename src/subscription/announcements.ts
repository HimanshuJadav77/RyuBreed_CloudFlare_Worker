import { Env } from '../config';
import { FirestoreClient } from '../firebase/firestore';
import {
  FcmNotificationPayload,
  FcmSendResult,
  sendFcmNotificationDetailed,
  sendFcmNotifications,
} from '../firebase/fcm';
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
  | 'queued'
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
export const PUSH_BATCH_SIZE = 20;
const MAX_SUBREQUESTS_PER_BATCH = 36;
const MAX_QUEUE_RETRY_ROUNDS = 3;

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
      ['not_requested', 'pending', 'queued', 'sending', 'sent', 'partial', 'failed', 'skipped'].includes(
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

async function listAllCollectionDocs(
  firestore: FirestoreClient,
  collectionId: string,
  maxPages = 25
): Promise<Record<string, unknown>[]> {
  const maybeList = (
    firestore as unknown as {
      listDocuments?: (
        col: string,
        pageSize?: number,
        pageToken?: string
      ) => Promise<{ documents: Record<string, unknown>[]; nextPageToken?: string }>;
    }
  ).listDocuments;

  if (typeof maybeList === 'function') {
    const out: Record<string, unknown>[] = [];
    let pageToken: string | undefined;
    for (let page = 0; page < maxPages; page++) {
      const resp = await maybeList.call(firestore, collectionId, 300, pageToken);
      if (Array.isArray(resp.documents) && resp.documents.length > 0) {
        out.push(...resp.documents);
      }
      if (!resp.nextPageToken) break;
      pageToken = resp.nextPageToken;
    }
    if (out.length > 0) return out;
  }

  return firestore.runQuery(collectionId, [], 5000).catch(() => []);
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
        listAllCollectionDocs(firestore, 'institutes'),
        listAllCollectionDocs(firestore, 'subscriptions'),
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
  instituteCount: number;
  tokenCount: number;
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
  const targetPlanIds =
    Array.isArray(input.targetPlanIds) && input.targetPlanIds.length > 0
      ? Array.from(new Set(input.targetPlanIds.map((x) => String(x).trim()).filter(Boolean)))
      : typeof input.targetPlanId === 'string' && input.targetPlanId.trim()
        ? [input.targetPlanId.trim()]
        : [];

  const [institutes, subscriptions] = await Promise.all([
    listAllCollectionDocs(firestore, 'institutes'),
    listAllCollectionDocs(firestore, 'subscriptions'),
  ]);

  const matched = await resolveMatchedInstitutes(
    firestore,
    targetType,
    targetInstituteIds,
    targetPlanIds,
    expiringWithinDays,
    { institutes, subscriptions }
  );

  // Estimate registered FCM device tokens cleanly without exceeding subrequest budgets.
  const tokenSet = new Set<string>();
  const missingRoot: MatchedInstitute[] = [];
  for (const m of matched) {
    if (Array.isArray(m.preloadedTokens) && m.preloadedTokens.length > 0) {
      for (const t of m.preloadedTokens) tokenSet.add(t);
    } else {
      missingRoot.push(m);
    }
  }
  const probeTargets = missingRoot.slice(0, 15);
  if (probeTargets.length > 0) {
    const probed = await Promise.all(
      probeTargets.map((ctx) => resolveInstituteFcmTokens(firestore, ctx))
    );
    for (const grp of probed) {
      for (const t of grp) tokenSet.add(t);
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
  send?: (env: Env, payload: FcmNotificationPayload) => Promise<boolean | FcmSendResult>;
  batchSize?: number;
}

export interface AnnouncementPushQueueItem {
  instituteId: string;
  ownerUid: string | null;
  preloadedTokens: string[];
}

export interface QueuedPushToken {
  token: string;
  instituteId?: string;
}

export type QueuedPushTokenEntry = string | QueuedPushToken;

export interface AnnouncementPushQueueJob {
  announcementId: string;
  status: 'queued' | 'sending' | 'sent' | 'partial' | 'failed' | 'skipped';
  payload: Omit<FcmNotificationPayload, 'token'>;
  pendingInstitutes: AnnouncementPushQueueItem[];
  pendingTokens: QueuedPushTokenEntry[];
  retryTokens: QueuedPushTokenEntry[];
  seenTokenHashes: string[];
  totalRecipients: number;
  resolvedInstitutes: number;
  totalDevices: number;
  delivered: number;
  failed: number;
  attempts: number;
  maxAttempts: number;
  lastError: string | null;
  createdAt: string;
  updatedAt: string;
  completedAt: string | null;
}

function normalizeQueuedToken(entry: QueuedPushTokenEntry): QueuedPushToken {
  if (typeof entry === 'string') {
    return { token: entry.trim() };
  }
  return {
    token: String(entry?.token || '').trim(),
    instituteId: typeof entry?.instituteId === 'string' && entry.instituteId.trim()
      ? entry.instituteId.trim()
      : undefined,
  };
}

export interface AnnouncementQueueBatchResult {
  announcement: SystemAnnouncement;
  queue: {
    announcementId: string;
    status: AnnouncementPushQueueJob['status'];
    done: boolean;
    remainingInstitutes: number;
    remainingTokens: number;
    retryTokens: number;
    totalRecipients: number;
    resolvedInstitutes: number;
    totalDevices: number;
    delivered: number;
    failed: number;
    lastError: string | null;
  };
}

export interface ProcessingLock {
  lockKey: string;
  acquiredAt: string;
  expiresAt: string;
}

const PROCESSING_LOCK_TTL_MS = 5 * 60 * 1000; // 5 minutes

function tokenFingerprint(token: string): string {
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

function buildAnnouncementPushPayload(announcement: SystemAnnouncement, instituteId?: string): Omit<FcmNotificationPayload, 'token'> {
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

function toQueueSummary(job: AnnouncementPushQueueJob): AnnouncementQueueBatchResult['queue'] {
  const done =
    (job.status === 'sent' ||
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
      return false;
    }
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
  await firestore
    .setDocument(lockKey, { lockKey, acquiredAt: '', expiresAt: '' } as unknown as Record<string, unknown>)
    .catch(() => undefined);
}

/**
 * Resolves all matched institutes (without truncation) and creates a persistent
 * delivery queue job in Firestore so arbitrarily large audiences can be sent safely.
 */
export async function enqueueAnnouncementPush(
  firestore: FirestoreClient,
  announcement: SystemAnnouncement
): Promise<AnnouncementPushQueueJob> {
  const matched = await resolveMatchedInstitutes(
    firestore,
    announcement.targetType,
    announcement.targetInstituteIds,
    announcement.targetPlanIds,
    announcement.expiringWithinDays
  );

  const now = nowIso();
  const pendingInstitutes: AnnouncementPushQueueItem[] = matched.map((m) => ({
    instituteId: m.instituteId,
    ownerUid: m.ownerUid,
    preloadedTokens: Array.isArray(m.preloadedTokens) ? m.preloadedTokens : [],
  }));

  const initialStatus: AnnouncementPushQueueJob['status'] =
    matched.length === 0 ? 'skipped' : 'queued';

  const job: AnnouncementPushQueueJob = {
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
    .setDocument(`announcement_push_queue/${announcement.id}`, job as unknown as Record<string, unknown>, false)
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
  } else {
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

export async function getAnnouncementQueueStatus(
  firestore: FirestoreClient,
  announcementId: string
): Promise<AnnouncementQueueBatchResult['queue'] | null> {
  const job = await firestore
    .getDocument<AnnouncementPushQueueJob>(`announcement_push_queue/${announcementId}`)
    .catch(() => null);
  if (!job || !job.announcementId) return null;
  return toQueueSummary({
    ...job,
    pendingInstitutes: Array.isArray(job.pendingInstitutes) ? job.pendingInstitutes : [],
    pendingTokens: Array.isArray(job.pendingTokens) ? job.pendingTokens : [],
    retryTokens: Array.isArray(job.retryTokens) ? job.retryTokens : [],
    seenTokenHashes: Array.isArray(job.seenTokenHashes) ? job.seenTokenHashes : [],
  });
}

async function resolveItemTokensForQueue(
  firestore: FirestoreClient,
  item: AnnouncementPushQueueItem
): Promise<{ tokens: string[]; readsUsed: number }> {
  const tokens = new Set<string>();
  let readsUsed = 0;
  for (const t of item.preloadedTokens || []) {
    if (typeof t === 'string' && t.trim()) tokens.add(t.trim());
  }

  // Check settings/fcm once so multi-device tokens (fcmTokens) stored only in settings/fcm are included.
  readsUsed++;
  const settingsFcm = await firestore
    .getDocument<Record<string, unknown>>(`institutes/${item.instituteId}/settings/fcm`)
    .catch(() => null);
  collectTokens(settingsFcm, tokens);

  if ((item.preloadedTokens?.length || 0) === 0) {
    if (tokens.size === 0) {
      readsUsed++;
      const [settingsNotif, denormDoc] = await Promise.all([
        firestore
          .getDocument<Record<string, unknown>>(`institutes/${item.instituteId}/settings/notifications`)
          .catch(() => null),
        firestore
          .getDocument<{ tokens?: string[] }>(`institutes/${item.instituteId}/fcm_tokens`)
          .catch(() => null),
      ]);
      readsUsed++;
      collectTokens(settingsNotif, tokens);
      if (Array.isArray(denormDoc?.tokens)) {
        for (const t of denormDoc.tokens) {
          if (typeof t === 'string' && t.trim()) tokens.add(t.trim());
        }
      }
    }
    if (item.ownerUid) {
      readsUsed++;
      const userDoc = await firestore
        .getDocument<Record<string, unknown>>(`users/${item.ownerUid}`)
        .catch(() => null);
      collectTokens(userDoc, tokens);
    }
  }

  return { tokens: Array.from(tokens), readsUsed };
}

async function sendTokenBatchWithDetails(
  env: Env,
  tokens: string[],
  payload: Omit<FcmNotificationPayload, 'token'>,
  deps: AnnouncementPushDeps = {}
): Promise<FcmSendResult[]> {
  if (tokens.length === 0) return [];
  if (deps.send) {
    const settled = await Promise.allSettled(
      tokens.map(async (token): Promise<FcmSendResult> => {
        const res = await deps.send!(env, { ...payload, token });
        if (typeof res === 'boolean') {
          return { token, success: res, retryable: !res };
        }
        return res;
      })
    );
    return settled.map((s, idx) =>
      s.status === 'fulfilled'
        ? s.value
        : {
            token: tokens[idx],
            success: false,
            error: s.reason instanceof Error ? s.reason.message : String(s.reason),
            retryable: true,
          }
    );
  }
  const batch = await sendFcmNotifications(env, tokens, payload);
  return batch.results;
}

/**
 * Processes one bounded queue batch for an announcement so each Cloudflare Worker
 * invocation stays safely within subrequest & CPU limits regardless of total audience size.
 */
export async function processAnnouncementPushBatch(
  env: Env,
  firestore: FirestoreClient,
  announcementId: string,
  deps: AnnouncementPushDeps = {}
): Promise<AnnouncementQueueBatchResult> {
  const lockAcquired = await acquireProcessingLock(firestore, announcementId);
  const rawAnn = await firestore
    .getDocument<Record<string, unknown>>(`system_announcements/${announcementId}`)
    .catch(() => null);
  if (!rawAnn) {
    if (lockAcquired) await releaseProcessingLock(firestore, announcementId);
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
      .getDocument<AnnouncementPushQueueJob>(`announcement_push_queue/${announcementId}`)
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

    const alreadyTerminal =
      (job.status === 'sent' ||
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

    const seenSet = new Set<string>(job.seenTokenHashes);
    let tokensSentThisBatch = 0;

    const sendGroupedEntries = async (
      entries: QueuedPushToken[],
      allowRetryRequeue: boolean
    ): Promise<void> => {
      if (entries.length === 0) return;
      const byInst = new Map<string, string[]>();
      for (const entry of entries) {
        if (!entry.token) continue;
        const key = entry.instituteId || '';
        const list = byInst.get(key) || [];
        list.push(entry.token);
        byInst.set(key, list);
      }
      for (const [instKey, instTokens] of byInst.entries()) {
        const instPayload = instKey
          ? buildAnnouncementPushPayload(announcement, instKey)
          : job!.payload;
        const sendResults = await sendTokenBatchWithDetails(env, instTokens, instPayload, deps);
        for (const r of sendResults) {
          if (r.success) {
            job!.delivered += 1;
          } else if (
            r.retryable &&
            !r.permanentFailure &&
            allowRetryRequeue
          ) {
            job!.retryTokens.push(instKey ? { token: r.token, instituteId: instKey } : r.token);
          } else {
            job!.failed += 1;
          }
        }
        tokensSentThisBatch += instTokens.length;
        subrequestsRemaining -= instTokens.length;
      }
    };

    // 1. Always drain previously queued pendingTokens first so no resolved tokens ever stay stranded
    if (job.pendingTokens.length > 0 && tokensSentThisBatch < tokenBatchLimit && subrequestsRemaining > 0) {
      const drainCount = Math.min(
        job.pendingTokens.length,
        tokenBatchLimit - tokensSentThisBatch,
        Math.max(1, subrequestsRemaining)
      );
      const batchEntries = job.pendingTokens.splice(0, drainCount).map(normalizeQueuedToken);
      await sendGroupedEntries(batchEntries, true);
    }

    // 2. Resolve and immediately send pendingInstitutes within this batch's subrequest budget
    while (
      job.pendingInstitutes.length > 0 &&
      tokensSentThisBatch < tokenBatchLimit &&
      subrequestsRemaining >= 2
    ) {
      const nextInst = job.pendingInstitutes.shift()!;
      const { tokens: resolved, readsUsed } = await resolveItemTokensForQueue(firestore, nextInst);
      subrequestsRemaining -= Math.max(1, readsUsed);
      job.resolvedInstitutes = (job.resolvedInstitutes || 0) + 1;

      if (resolved.length === 0) {
        continue;
      }

      const newTokens: string[] = [];
      for (const token of resolved) {
        const clean = token.trim();
        if (!clean) continue;
        const fp = tokenFingerprint(clean);
        if (seenSet.has(fp)) continue;
        seenSet.add(fp);
        job.seenTokenHashes.push(fp);
        newTokens.push(clean);
        job.totalDevices = (job.totalDevices || 0) + 1;
      }

      if (newTokens.length === 0) continue;

      const allowedNow = Math.max(
        0,
        Math.min(
          newTokens.length,
          tokenBatchLimit - tokensSentThisBatch,
          subrequestsRemaining
        )
      );
      const tokensToSend = newTokens.slice(0, allowedNow);
      const overflowTokens = newTokens.slice(allowedNow);

      for (const overflow of overflowTokens) {
        job.pendingTokens.push({ token: overflow, instituteId: nextInst.instituteId });
      }

      if (tokensToSend.length > 0) {
        await sendGroupedEntries(
          tokensToSend.map((t) => ({ token: t, instituteId: nextInst.instituteId })),
          true
        );
      }
    }

    // 3. Process retryTokens only after pendingInstitutes and pendingTokens are empty
    if (
      job.pendingInstitutes.length === 0 &&
      job.pendingTokens.length === 0 &&
      job.retryTokens.length > 0 &&
      tokensSentThisBatch < tokenBatchLimit &&
      subrequestsRemaining > 0
    ) {
      job.attempts = (job.attempts || 0) + 1;
      const retryCount = Math.min(
        job.retryTokens.length,
        tokenBatchLimit - tokensSentThisBatch,
        Math.max(1, subrequestsRemaining)
      );
      const retryEntries = job.retryTokens.splice(0, retryCount).map(normalizeQueuedToken);
      const canRetryAgain = job.attempts < (job.maxAttempts || MAX_QUEUE_RETRY_ROUNDS);
      await sendGroupedEntries(retryEntries, canRetryAgain);
    }

    // If retry attempts are exhausted and no more retries remain, count remaining retryTokens as failed
    if (
      job.pendingInstitutes.length === 0 &&
      job.pendingTokens.length === 0 &&
      job.retryTokens.length > 0 &&
      job.attempts >= (job.maxAttempts || MAX_QUEUE_RETRY_ROUNDS)
    ) {
      job.failed += job.retryTokens.length;
      job.retryTokens = [];
    }

    const moreWorkRemains =
      job.pendingInstitutes.length > 0 ||
      job.pendingTokens.length > 0 ||
      job.retryTokens.length > 0;

    const now = nowIso();
    let pushResult: AnnouncementPushResult;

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
    } else {
      let finalStatus: AnnouncementPushStatus;
      let finalError: string | null = null;

      if (job.totalRecipients === 0) {
        finalStatus = 'skipped';
        finalError = 'No institutes matched this audience.';
      } else if (job.totalDevices === 0) {
        finalStatus = 'skipped';
        finalError = 'No FCM device tokens registered for the matched institutes.';
      } else if (job.delivered > 0) {
        finalStatus = job.failed > 0 ? 'partial' : 'sent';
        if (job.failed > 0) {
          finalError = `${job.failed} of ${job.totalDevices} device push deliveries failed.`;
        }
      } else {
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
          action:
            finalStatus === 'sent' || finalStatus === 'partial'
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
        .setDocument(
          `announcement_push_queue/${announcement.id}`,
          job as unknown as Record<string, unknown>,
          false
        )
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
  } finally {
    await releaseProcessingLock(firestore, announcementId);
  }
}

async function dispatchAnnouncementPush(
  env: Env,
  firestore: FirestoreClient,
  announcement: SystemAnnouncement,
  deps: AnnouncementPushDeps = {}
): Promise<SystemAnnouncement> {
  await enqueueAnnouncementPush(firestore, announcement);
  const { announcement: updated } = await processAnnouncementPushBatch(
    env,
    firestore,
    announcement.id,
    deps
  );
  return updated;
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
  const rawPriority =
    typeof input.priority === 'string' && VALID_PRIORITIES.has(input.priority.trim())
      ? input.priority.trim()
      : input.severity === 'critical'
        ? 'high'
        : 'normal';
  const priority = rawPriority as AnnouncementPriority;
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
  const targetPlanIds =
    Array.isArray(input.targetPlanIds) && input.targetPlanIds.length > 0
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
      (current.pushStatus === 'pending' ||
        current.pushStatus === 'queued' ||
        current.pushStatus === 'sending');
    if (shouldPush) {
      try {
        let result: SystemAnnouncement;
        if (current.pushStatus === 'queued' || current.pushStatus === 'sending') {
          const batchRes = await processAnnouncementPushBatch(env, firestore, current.id, deps);
          result = batchRes.announcement;
        } else {
          result = await dispatchAnnouncementPush(env, firestore, current, deps);
        }
        if (result.pushStatus === 'sent' || result.pushStatus === 'partial') pushed++;
        else if (result.pushStatus === 'failed') failed++;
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
