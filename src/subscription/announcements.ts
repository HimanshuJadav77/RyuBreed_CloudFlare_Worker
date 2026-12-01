import { FirestoreClient } from '../firebase/firestore';
import { AppError, NotFoundError } from '../utils/errors';
import { nowIso } from '../utils/dates';

export type AnnouncementType = 'announcement' | 'maintenance' | 'subscription_reminder';
export type AnnouncementPriority = 'low' | 'normal' | 'high';
export type AnnouncementTargetType =
  | 'all'
  | 'selected'
  | 'plan'
  | 'trial'
  | 'active'
  | 'expired_or_revoked';
export type AnnouncementStatus = 'draft' | 'scheduled' | 'published' | 'expired' | 'cancelled';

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
  deliveryChannel: 'in_app';
  createdBy: string;
  createdAt: string;
  updatedAt: string;
  publishedAt?: string | null;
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
]);

function sanitizeText(raw: string): string {
  return raw.replace(/[<>]/g, '').trim();
}

function normalizeTargetType(raw: unknown): AnnouncementTargetType {
  const str = typeof raw === 'string' ? raw.trim() : 'all';
  return VALID_TARGET_TYPES.has(str) ? (str as AnnouncementTargetType) : 'all';
}

interface InstituteTargetContext {
  instituteId: string;
  planId: string;
  subscriptionStatus: string;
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
  return { instituteId, planId, subscriptionStatus };
}

function matchesTargetContext(
  targetType: AnnouncementTargetType,
  targetInstituteIds: string[],
  targetPlanIds: string[],
  ctx: InstituteTargetContext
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
    default:
      return false;
  }
}

export async function listAnnouncements(
  firestore: FirestoreClient,
  limit = 100
): Promise<SystemAnnouncement[]> {
  const rows = await firestore.runQuery('system_announcements', [], limit).catch(() => []);
  const nowMs = Date.now();
  return rows.map((r) => {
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
      deliveryChannel: 'in_app',
      createdBy: String(r.createdBy || ''),
      createdAt: String(r.createdAt || ''),
      updatedAt: String(r.updatedAt || ''),
      publishedAt: typeof r.publishedAt === 'string' ? r.publishedAt : null,
    };
  });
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
  };

  const needsSubscriptionContext = all.some(
    (a) =>
      a.targetType === 'plan' ||
      a.targetType === 'trial' ||
      a.targetType === 'active' ||
      a.targetType === 'expired_or_revoked'
  );

  if (instituteId && needsSubscriptionContext) {
    const inst = await firestore
      .getDocument<Record<string, unknown>>(`institutes/${instituteId}`)
      .catch(() => null);
    let sub: Record<string, unknown> | null = null;
    const activeSubId = inst?.activeSubscriptionId ? String(inst.activeSubscriptionId) : '';
    if (activeSubId) {
      sub = await firestore
        .getDocument<Record<string, unknown>>(`subscriptions/${activeSubId}`)
        .catch(() => null);
    }
    if (!sub) {
      const subs = await firestore
        .runQuery(
          'subscriptions',
          [{ field: 'instituteId', op: 'EQUAL', value: instituteId }],
          5
        )
        .catch(() => []);
      if (subs.length > 0) sub = subs[0];
    }
    targetCtx = resolveInstituteTargetContext(inst || { instituteId }, sub);
  }

  return all.filter((a) => {
    if (!a.isActive) return false;
    if (a.status === 'cancelled' || a.status === 'expired' || a.status === 'draft') {
      return false;
    }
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
      targetCtx
    );
  });
}

export async function previewAnnouncementAudience(
  firestore: FirestoreClient,
  input: Record<string, unknown>
): Promise<{
  targetType: AnnouncementTargetType;
  estimatedCount: number;
  matchedInstituteIds: string[];
  totalEvaluated: number;
}> {
  const targetType = normalizeTargetType(input.targetType);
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

  const subById = new Map<string, Record<string, unknown>>();
  const subByInst = new Map<string, Record<string, unknown>>();
  for (const s of subscriptions) {
    const sid = String(s.id || s._id || '');
    if (sid) subById.set(sid, s);
    const iid = String(s.instituteId || '');
    if (iid && !subByInst.has(iid)) subByInst.set(iid, s);
  }

  const matchedInstituteIds: string[] = [];
  for (const inst of institutes) {
    const iid = String(inst.instituteId || inst._id || inst.id || '').trim();
    if (!iid) continue;
    const activeSubId = inst.activeSubscriptionId ? String(inst.activeSubscriptionId) : '';
    const sub = (activeSubId ? subById.get(activeSubId) : null) || subByInst.get(iid) || null;
    const ctx = resolveInstituteTargetContext(inst, sub);
    if (matchesTargetContext(targetType, targetInstituteIds, targetPlanIds, ctx)) {
      matchedInstituteIds.push(iid);
    }
  }

  return {
    targetType,
    estimatedCount: matchedInstituteIds.length,
    matchedInstituteIds: matchedInstituteIds.slice(0, 50),
    totalEvaluated: institutes.length,
  };
}

export async function saveAnnouncement(
  firestore: FirestoreClient,
  input: Record<string, unknown>,
  adminUid: string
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
  const status = (typeof input.status === 'string' ? input.status.trim() : 'draft') as AnnouncementStatus;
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
  const now = nowIso();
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
    deliveryChannel: 'in_app',
    createdBy: existing?.createdBy || adminUid,
    createdAt: existing?.createdAt || now,
    updatedAt: now,
    publishedAt:
      status === 'published'
        ? existing?.publishedAt || now
        : existing?.publishedAt || null,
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

  return record;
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
