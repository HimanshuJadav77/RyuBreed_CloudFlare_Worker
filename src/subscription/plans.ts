import {
  AccessMode,
  DEFAULT_DAILY_BACKUP_RESTORE_LIMIT,
  FEATURE_KEYS,
  FeatureKey,
  PlanQuotas,
  SCREEN_KEYS,
  ScreenKey,
  SUBSCRIPTION_PLANS,
  DynamicPlanDef,
} from '../config';
import { FirestoreClient } from '../firebase/firestore';
import { AppError, ConflictError, NotFoundError } from '../utils/errors';
import { nowIso } from '../utils/dates';

export type SubscriptionPlanDef = DynamicPlanDef;

export interface PlanCatalogDoc {
  plans: DynamicPlanDef[];
  plansVersion: number;
  trialDurationDays: number;
  updatedAt?: string;
  updatedBy?: string;
}

const CURRENCY_SYMBOLS: Record<string, string> = {
  INR: '₹',
  USD: '$',
  EUR: '€',
  GBP: '£',
  AED: 'AED ',
  SGD: 'S$',
};

export function resolveCurrencySymbol(currency?: string, explicitSymbol?: string): string {
  if (explicitSymbol && explicitSymbol.trim().length > 0) {
    return explicitSymbol.trim();
  }
  const code = (currency || 'INR').trim().toUpperCase();
  return CURRENCY_SYMBOLS[code] || `${code} `;
}

function normalizeAccessMode(raw: unknown, fallback: AccessMode = 'full'): AccessMode {
  if (typeof raw !== 'string') return fallback;
  const v = raw.trim().toLowerCase();
  if (v === 'full' || v === 'read_only' || v === 'readonly' || v === 'locked') {
    return v === 'readonly' ? 'read_only' : (v as AccessMode);
  }
  return fallback;
}

function normalizeQuotaNum(raw: unknown, fallback: number): number {
  if (raw === null || raw === undefined) return fallback;
  const n = Number(raw);
  if (!Number.isFinite(n)) return fallback;
  if (n < 0 || n >= 999999) return -1; // -1 represents Unlimited
  return Math.floor(n);
}

function buildDefaultPermissions(
  existingSeed?: DynamicPlanDef
): {
  quotas: PlanQuotas;
  screenPermissions: Record<ScreenKey, AccessMode>;
  featurePermissions: Record<FeatureKey, AccessMode>;
} {
  if (existingSeed) {
    return {
      quotas: { ...existingSeed.quotas },
      screenPermissions: { ...existingSeed.screenPermissions },
      featurePermissions: { ...existingSeed.featurePermissions },
    };
  }
  const screenPermissions = {} as Record<ScreenKey, AccessMode>;
  for (const s of SCREEN_KEYS) screenPermissions[s] = 'full';
  const featurePermissions = {} as Record<FeatureKey, AccessMode>;
  for (const f of FEATURE_KEYS) featurePermissions[f] = 'full';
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
export function normalizePlanDef(raw: Record<string, unknown>, index = 0): DynamicPlanDef {
  const rawId = String(raw.id || `plan_${index + 1}`).trim();
  const seedMatch = SUBSCRIPTION_PLANS.find((p) => p.id.toLowerCase() === rawId.toLowerCase());
  const defaults = buildDefaultPermissions(seedMatch);

  const currency = String(raw.currency || seedMatch?.currency || 'INR').trim().toUpperCase() || 'INR';
  const currencySymbol = resolveCurrencySymbol(
    currency,
    typeof raw.currencySymbol === 'string' ? raw.currencySymbol : seedMatch?.currencySymbol
  );

  const priceNum = Number(raw.price ?? raw.priceINR ?? seedMatch?.price ?? 0);
  const price = Number.isFinite(priceNum) && priceNum >= 0 ? priceNum : 0;
  const rawAnnual = Number(raw.annualPrice ?? raw.annualPriceINR ?? seedMatch?.annualPrice ?? price * 12);
  const annualPrice = Number.isFinite(rawAnnual) && rawAnnual >= 0 ? rawAnnual : price * 12;
  const durationNum = Number(raw.durationDays ?? seedMatch?.durationDays ?? 30);
  const durationDays = Number.isFinite(durationNum) && durationNum > 0 ? Math.round(durationNum) : 30;

  const rawQuotas = (raw.quotas && typeof raw.quotas === 'object'
    ? (raw.quotas as Record<string, unknown>)
    : {}) as Record<string, unknown>;

  const quotas: PlanQuotas = {
    maxStudents: normalizeQuotaNum(rawQuotas.maxStudents ?? raw.maxStudents, defaults.quotas.maxStudents),
    maxBatches: normalizeQuotaNum(rawQuotas.maxBatches ?? raw.maxBatches, defaults.quotas.maxBatches),
    maxStaff: normalizeQuotaNum(rawQuotas.maxStaff ?? raw.maxStaff, defaults.quotas.maxStaff),
    dailyBackupRestoreLimit: Math.max(
      0,
      normalizeQuotaNum(
        rawQuotas.dailyBackupRestoreLimit ?? raw.dailyBackupRestoreLimit,
        defaults.quotas.dailyBackupRestoreLimit
      )
    ),
  };
  if (quotas.dailyBackupRestoreLimit === -1) {
    quotas.dailyBackupRestoreLimit = DEFAULT_DAILY_BACKUP_RESTORE_LIMIT;
  }

  const rawScreenPerms = (raw.screenPermissions && typeof raw.screenPermissions === 'object'
    ? (raw.screenPermissions as Record<string, unknown>)
    : {}) as Record<string, unknown>;
  const screenPermissions = {} as Record<ScreenKey, AccessMode>;
  for (const key of SCREEN_KEYS) {
    screenPermissions[key] = normalizeAccessMode(rawScreenPerms[key], defaults.screenPermissions[key]);
  }

  const rawFeaturePerms = (raw.featurePermissions && typeof raw.featurePermissions === 'object'
    ? (raw.featurePermissions as Record<string, unknown>)
    : {}) as Record<string, unknown>;
  const featurePermissions = {} as Record<FeatureKey, AccessMode>;
  for (const key of FEATURE_KEYS) {
    featurePermissions[key] = normalizeAccessMode(rawFeaturePerms[key], defaults.featurePermissions[key]);
  }

  const features = Array.isArray(raw.features)
    ? raw.features.filter((f): f is string => typeof f === 'string' && f.trim().length > 0).map((f) => f.trim())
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

export async function resolvePlanCatalogDoc(
  firestore?: FirestoreClient
): Promise<PlanCatalogDoc> {
  if (firestore) {
    try {
      const doc = await firestore.getDocument<{
        plans?: unknown[];
        plansVersion?: number;
        trialDurationDays?: number;
        updatedAt?: string;
        updatedBy?: string;
      }>('system_config/plans');
      if (doc && Array.isArray(doc.plans) && doc.plans.length > 0) {
        const normalized = doc.plans
          .filter((p): p is Record<string, unknown> => Boolean(p && typeof p === 'object'))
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
    } catch {
      // Fallback cleanly to initial seed catalog on read error
    }
  }
  return {
    plans: SUBSCRIPTION_PLANS.map((p, i) => normalizePlanDef(p as unknown as Record<string, unknown>, i)),
    plansVersion: 1,
    trialDurationDays: 7,
  };
}

/**
 * Resolves subscription plans authoritatively from Firestore `system_config/plans`.
 * By default filters out archived or inactive plans unless explicitly requested by Admin views.
 */
export async function resolveDynamicPlans(
  firestore?: FirestoreClient,
  options: { includeArchived?: boolean; includeInactive?: boolean } = {}
): Promise<DynamicPlanDef[]> {
  const catalog = await resolvePlanCatalogDoc(firestore);
  return catalog.plans.filter((p) => {
    if (!options.includeArchived && p.archived) return false;
    if (!options.includeInactive && !p.isActive) return false;
    return true;
  });
}

export function findPlanById(
  plans: DynamicPlanDef[],
  rawPlanId?: string,
  options: { allowInactiveOrArchived?: boolean; fallbackFirst?: boolean } = {}
): DynamicPlanDef | null {
  const normalized = (rawPlanId || '').trim().toLowerCase();
  if (normalized) {
    const exact = plans.find((p) => p.id.toLowerCase() === normalized);
    if (exact && (options.allowInactiveOrArchived || (!exact.archived && exact.isActive))) {
      return exact;
    }
    // Legacy alias matching only when the exact dynamic ID is absent
    const aliasId =
      normalized === 'smart299' || normalized === 'smart'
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
export function matchPlanById(
  plans: DynamicPlanDef[],
  rawPlanId?: string
): DynamicPlanDef {
  return (
    findPlanById(plans, rawPlanId, { allowInactiveOrArchived: true, fallbackFirst: true }) ||
    SUBSCRIPTION_PLANS[0]
  );
}

/**
 * Resolves the plan used for automatic 7-day trials dynamically from DB:
 * Prefers `isTrialDefault === true`, else highest-displayOrder active plan.
 */
export async function resolveTrialPlan(firestore?: FirestoreClient): Promise<DynamicPlanDef> {
  const activePlans = await resolveDynamicPlans(firestore, {
    includeArchived: false,
    includeInactive: false,
  });
  if (activePlans.length === 0) {
    return SUBSCRIPTION_PLANS[SUBSCRIPTION_PLANS.length - 1];
  }
  const explicit = activePlans.find((p) => p.isTrialDefault);
  if (explicit) return explicit;
  const byOrder = [...activePlans].sort((a, b) => b.displayOrder - a.displayOrder);
  return byOrder[0];
}

export function sanitizePlanPayload(
  input: Record<string, unknown>,
  existing?: DynamicPlanDef,
  defaultOrder = 1
): DynamicPlanDef {
  const rawId = typeof input.id === 'string' && input.id.trim().length > 0
    ? input.id.trim()
    : existing?.id;
  if (!rawId) {
    throw new AppError('Plan ID is required', 400, 'INVALID_PLAN_ID');
  }
  if (!/^[a-zA-Z0-9_-]{2,64}$/.test(rawId)) {
    throw new AppError(
      'Plan ID must be 2–64 characters containing only letters, numbers, underscores, or hyphens',
      400,
      'INVALID_PLAN_ID'
    );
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
  const annualPrice =
    parsedAnnual !== undefined && Number.isFinite(parsedAnnual) && parsedAnnual >= 1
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
    for (const [k, v] of Object.entries(input.screenPermissions as Record<string, unknown>)) {
      if (!(SCREEN_KEYS as readonly string[]).includes(k)) {
        throw new AppError(`Unknown screen permission key: ${k}`, 400, 'INVALID_SCREEN_KEY');
      }
      if (typeof v !== 'string' || !allowedModes.has(v.trim().toLowerCase())) {
        throw new AppError(`Invalid access mode for screen ${k}: ${String(v)}`, 400, 'INVALID_ACCESS_MODE');
      }
    }
  }
  if (input.featurePermissions && typeof input.featurePermissions === 'object') {
    for (const [k, v] of Object.entries(input.featurePermissions as Record<string, unknown>)) {
      if (!(FEATURE_KEYS as readonly string[]).includes(k)) {
        throw new AppError(`Unknown feature permission key: ${k}`, 400, 'INVALID_FEATURE_KEY');
      }
      if (typeof v !== 'string' || !allowedModes.has(v.trim().toLowerCase())) {
        throw new AppError(`Invalid access mode for feature ${k}: ${String(v)}`, 400, 'INVALID_ACCESS_MODE');
      }
    }
  }
  const rawQuotas = (input.quotas && typeof input.quotas === 'object' ? input.quotas : input) as Record<string, unknown>;
  for (const qKey of ['maxStudents', 'maxBatches', 'maxStaff'] as const) {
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
  const merged = normalizePlanDef(
    {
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
    },
    defaultOrder - 1
  );

  return merged;
}

async function persistPlanCatalog(
  firestore: FirestoreClient,
  plans: DynamicPlanDef[],
  plansVersion: number,
  adminUid: string,
  auditAction: string,
  auditDetails: Record<string, unknown>
): Promise<PlanCatalogDoc> {
  const sorted = [...plans].sort((a, b) => a.displayOrder - b.displayOrder);
  const now = nowIso();
  await firestore.setDocument(
    'system_config/plans',
    {
      plans: sorted,
      plansVersion,
      trialDurationDays: 7,
      updatedAt: now,
      updatedBy: adminUid,
    },
    false
  );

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

export async function createDynamicPlan(
  firestore: FirestoreClient,
  input: Record<string, unknown>,
  adminUid: string
): Promise<{ plan: DynamicPlanDef; catalog: PlanCatalogDoc }> {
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

  const saved = await persistPlanCatalog(
    firestore,
    plans,
    catalog.plansVersion + 1,
    adminUid,
    'PLAN_CREATED',
    { planId: normalized.id, planName: normalized.name, version: normalized.version }
  );

  return { plan: normalized, catalog: saved };
}

export async function updateDynamicPlan(
  firestore: FirestoreClient,
  planId: string,
  input: Record<string, unknown>,
  adminUid: string
): Promise<{ plan: DynamicPlanDef; catalog: PlanCatalogDoc }> {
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

  const saved = await persistPlanCatalog(
    firestore,
    plans,
    catalog.plansVersion + 1,
    adminUid,
    'PLAN_UPDATED',
    { planId: updated.id, planName: updated.name, version: updated.version }
  );

  return { plan: updated, catalog: saved };
}

export async function duplicateDynamicPlan(
  firestore: FirestoreClient,
  sourcePlanId: string,
  adminUid: string,
  overrides: { id?: string; name?: string } = {}
): Promise<{ plan: DynamicPlanDef; catalog: PlanCatalogDoc }> {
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

  const duplicated = sanitizePlanPayload(
    {
      ...source,
      id: candidateId,
      name: (overrides.name || `${source.name} (Copy)`).trim(),
      isTrialDefault: false,
      archived: false,
      isActive: false,
      displayOrder: catalog.plans.length + 1,
    },
    undefined,
    catalog.plans.length + 1
  );

  const plans = [...catalog.plans, duplicated];
  const saved = await persistPlanCatalog(
    firestore,
    plans,
    catalog.plansVersion + 1,
    adminUid,
    'PLAN_DUPLICATED',
    { sourcePlanId: source.id, newPlanId: duplicated.id }
  );

  return { plan: duplicated, catalog: saved };
}

export async function setDynamicPlanStatus(
  firestore: FirestoreClient,
  planId: string,
  patch: { isActive?: boolean; archived?: boolean },
  adminUid: string
): Promise<{ plan: DynamicPlanDef; catalog: PlanCatalogDoc }> {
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
  const otherActiveCount = catalog.plans.filter(
    (p, i) => i !== idx && p.isActive && !p.archived
  ).length;
  if ((!nextActive || nextArchived) && otherActiveCount === 0) {
    throw new AppError(
      'Cannot deactivate or archive the last active subscription plan',
      400,
      'LAST_ACTIVE_PLAN'
    );
  }

  const updated: DynamicPlanDef = {
    ...target,
    isActive: nextActive,
    archived: nextArchived,
    isTrialDefault: nextArchived ? false : target.isTrialDefault,
    version: target.version + 1,
    updatedAt: nowIso(),
  };

  const plans = catalog.plans.map((p, i) => (i === idx ? updated : p));
  const saved = await persistPlanCatalog(
    firestore,
    plans,
    catalog.plansVersion + 1,
    adminUid,
    nextArchived ? 'PLAN_ARCHIVED' : nextActive ? 'PLAN_ACTIVATED' : 'PLAN_DEACTIVATED',
    { planId: updated.id, isActive: updated.isActive, archived: updated.archived }
  );

  return { plan: updated, catalog: saved };
}

export async function deleteOrArchiveDynamicPlan(
  firestore: FirestoreClient,
  planId: string,
  adminUid: string,
  options: { archiveOnly?: boolean } = {}
): Promise<{ action: 'deleted' | 'archived'; catalog: PlanCatalogDoc }> {
  const catalog = await resolvePlanCatalogDoc(firestore);
  const idx = catalog.plans.findIndex((p) => p.id.toLowerCase() === planId.trim().toLowerCase());
  if (idx === -1) {
    throw new NotFoundError(`Subscription plan '${planId}' not found`);
  }

  const target = catalog.plans[idx];
  const otherActiveCount = catalog.plans.filter(
    (p, i) => i !== idx && p.isActive && !p.archived
  ).length;
  if (otherActiveCount === 0) {
    throw new AppError(
      'Cannot delete or archive the last active subscription plan',
      400,
      'LAST_ACTIVE_PLAN'
    );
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

  const isReferenced =
    subsUsingPlan.length > 0 || paymentsUsingPlan.length > 0 || instUsingPlan.length > 0;

  if (options.archiveOnly || isReferenced) {
    const { catalog: archivedCatalog } = await setDynamicPlanStatus(
      firestore,
      target.id,
      { archived: true, isActive: false },
      adminUid
    );
    return { action: 'archived', catalog: archivedCatalog };
  }

  const remainingPlans = catalog.plans.filter((_, i) => i !== idx);
  const saved = await persistPlanCatalog(
    firestore,
    remainingPlans,
    catalog.plansVersion + 1,
    adminUid,
    'PLAN_DELETED',
    { planId: target.id, planName: target.name }
  );

  return { action: 'deleted', catalog: saved };
}

export async function replaceDynamicPlans(
  firestore: FirestoreClient,
  rawPlans: unknown[],
  adminUid: string
): Promise<PlanCatalogDoc> {
  const catalog = await resolvePlanCatalogDoc(firestore);
  const existingMap = new Map(catalog.plans.map((p) => [p.id.toLowerCase(), p]));

  const sanitizedPlans = rawPlans.map((raw, idx) => {
    const obj = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
    const rawId = typeof obj.id === 'string' ? obj.id.trim().toLowerCase() : '';
    const existing = existingMap.get(rawId);
    return sanitizePlanPayload(obj, existing, idx + 1);
  });

  // Preserve unique IDs
  const seen = new Set<string>();
  for (const p of sanitizedPlans) {
    const key = p.id.toLowerCase();
    if (seen.has(key)) {
      throw new AppError(`Duplicate plan ID in payload: ${p.id}`, 400, 'DUPLICATE_PLAN_ID');
    }
    seen.add(key);
  }

  return persistPlanCatalog(
    firestore,
    sanitizedPlans,
    catalog.plansVersion + 1,
    adminUid,
    'PLANS_UPDATED',
    { plansCount: sanitizedPlans.length }
  );
}
