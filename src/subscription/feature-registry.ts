import {
  AccessMode,
  FEATURE_KEYS,
  FeatureKey,
  PlanQuotas,
  SCREEN_KEYS,
  ScreenKey,
} from '../config';
import { FirestoreClient } from '../firebase/firestore';
import { AppError } from '../utils/errors';
import { nowIso } from '../utils/dates';

export type FeatureType = 'screen' | 'feature';
export type FeatureAction = 'view' | 'create' | 'edit' | 'delete' | 'export';
export type FeatureCategory =
  | 'core'
  | 'operations'
  | 'academics'
  | 'communication'
  | 'reports'
  | 'administration'
  | 'sync';

export interface CanonicalFeatureDef {
  feature_id: string;
  feature_name: string;
  category: FeatureCategory;
  route_key: string | null;
  feature_type: FeatureType;
  supported_actions: FeatureAction[];
  enabled: boolean;
  minimum_app_version: string;
}

export interface GlobalFeatureOverride {
  enabled?: boolean;
  feature_name?: string;
  minimum_app_version?: string;
}

export interface GlobalFeaturesDoc {
  features?: Record<string, GlobalFeatureOverride>;
  updatedAt?: string;
  updatedBy?: string;
}

export interface InstituteFeatureRestriction {
  restricted: boolean;
  reason?: string;
  expiresAt?: string | null;
  createdBy?: string;
  createdAt?: string;
}

export interface EffectiveFeatureAccess {
  feature_id: string;
  plan_allowed: AccessMode;
  globally_enabled: boolean;
  institute_restricted: boolean;
  effective_access: AccessMode;
  allowed_actions: FeatureAction[];
  restriction_reason: string | null;
  quota?: {
    limit: number;
    unlimited: boolean;
  };
}

export const ALWAYS_ACCESSIBLE_ROUTES = ['/profile', '/subscription'] as const;

export const CANONICAL_FEATURES: readonly CanonicalFeatureDef[] = [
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
] as const;

export function isKnownFeatureId(featureId: string): boolean {
  return (
    (SCREEN_KEYS as readonly string[]).includes(featureId) ||
    (FEATURE_KEYS as readonly string[]).includes(featureId)
  );
}

/**
 * Compares dotted semantic version strings (`a < b` returns -1, `a == b` 0, `a > b` 1).
 */
export function compareSemver(a: string, b: string): number {
  const pa = a.split('+')[0].split('-')[0].split('.').map((n) => parseInt(n, 10) || 0);
  const pb = b.split('+')[0].split('-')[0].split('.').map((n) => parseInt(n, 10) || 0);
  const len = Math.max(pa.length, pb.length, 3);
  for (let i = 0; i < len; i++) {
    const va = pa[i] ?? 0;
    const vb = pb[i] ?? 0;
    if (va < vb) return -1;
    if (va > vb) return 1;
  }
  return 0;
}

export async function resolveFeatureRegistry(
  firestore?: FirestoreClient
): Promise<CanonicalFeatureDef[]> {
  let overrides: Record<string, GlobalFeatureOverride> = {};
  if (firestore) {
    try {
      const doc = await firestore.getDocument<GlobalFeaturesDoc>('system_config/features');
      if (doc?.features && typeof doc.features === 'object') {
        overrides = doc.features;
      }
    } catch {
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
      feature_name:
        typeof ov.feature_name === 'string' && ov.feature_name.trim().length > 0
          ? ov.feature_name.trim()
          : base.feature_name,
      enabled: typeof ov.enabled === 'boolean' ? ov.enabled : base.enabled,
      minimum_app_version:
        typeof ov.minimum_app_version === 'string' && ov.minimum_app_version.trim().length > 0
          ? ov.minimum_app_version.trim()
          : base.minimum_app_version,
    };
  });
}

export function isValidSemver(version: string): boolean {
  return /^\d+\.\d+\.\d+$/.test(version.trim());
}

export async function updateGlobalFeatureOverrides(
  firestore: FirestoreClient,
  updates: Record<string, GlobalFeatureOverride>,
  adminUid: string
): Promise<{
  features: CanonicalFeatureDef[];
  previousValue: Record<string, GlobalFeatureOverride>;
  newValue: Record<string, GlobalFeatureOverride>;
  updatedKeys: string[];
}> {
  const existingDoc = await firestore
    .getDocument<GlobalFeaturesDoc>('system_config/features')
    .catch(() => null);
  const previousValue: Record<string, GlobalFeatureOverride> = {
    ...(existingDoc?.features || {}),
  };
  const merged: Record<string, GlobalFeatureOverride> = {
    ...previousValue,
  };
  const updatedKeys: string[] = [];

  for (const [featureId, patch] of Object.entries(updates)) {
    if (!isKnownFeatureId(featureId)) {
      throw new AppError(`Unknown feature ID: ${featureId}`, 400, 'INVALID_FEATURE_ID');
    }
    if (!patch || typeof patch !== 'object' || Array.isArray(patch)) {
      throw new AppError(`Invalid update payload for feature: ${featureId}`, 400, 'INVALID_INPUT');
    }
    const patchRecord = patch as Record<string, unknown>;
    if (patchRecord.route_key !== undefined) {
      throw new AppError('Route keys are immutable and cannot be modified remotely', 400, 'IMMUTABLE_FIELD');
    }
    if (patchRecord.supported_actions !== undefined) {
      const def = CANONICAL_FEATURES.find((f) => f.feature_id === featureId);
      const allowed = def ? (def.supported_actions as readonly string[]) : [];
      if (
        !Array.isArray(patchRecord.supported_actions) ||
        patchRecord.supported_actions.some((a) => !allowed.includes(String(a)))
      ) {
        throw new AppError(`Unsupported action in supported_actions for ${featureId}`, 400, 'UNSUPPORTED_ACTION');
      }
    }
    if (patch.minimum_app_version !== undefined) {
      if (typeof patch.minimum_app_version !== 'string' || !isValidSemver(patch.minimum_app_version)) {
        throw new AppError(
          `Invalid minimum_app_version for ${featureId}: expected semantic version X.Y.Z`,
          400,
          'INVALID_VERSION'
        );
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

function normalizeInstituteRestriction(
  raw: unknown
): InstituteFeatureRestriction {
  if (raw === true) {
    return { restricted: true, reason: 'restricted_by_admin' };
  }
  if (typeof raw === 'string' && raw.trim().length > 0) {
    return { restricted: true, reason: raw.trim() };
  }
  if (raw && typeof raw === 'object') {
    const obj = raw as Record<string, unknown>;
    const restricted = obj.restricted === true;
    const expiresAt =
      typeof obj.expiresAt === 'string' && obj.expiresAt.trim().length > 0
        ? obj.expiresAt.trim()
        : null;
    if (restricted && expiresAt) {
      const expMs = Date.parse(expiresAt);
      if (Number.isFinite(expMs) && expMs <= Date.now()) {
        // Temporary restriction expired: restore only manual restriction
        return { restricted: false, expiresAt };
      }
    }
    const reason =
      typeof obj.reason === 'string' && obj.reason.trim().length > 0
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

function actionsForAccessMode(
  supported: FeatureAction[],
  mode: AccessMode
): FeatureAction[] {
  if (mode === 'full') return [...supported];
  if (mode === 'read_only') return supported.includes('view') ? ['view'] : [];
  return [];
}

function quotaForFeature(
  featureId: string,
  quotas: PlanQuotas
): { limit: number; unlimited: boolean } | undefined {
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
export function resolveEffectiveEntitlements(params: {
  registry: CanonicalFeatureDef[];
  screenPermissions: Record<ScreenKey, AccessMode>;
  featurePermissions: Record<FeatureKey, AccessMode>;
  quotas: PlanQuotas;
  instituteRestrictions?: Record<string, unknown> | null;
  appVersion?: string | null;
  isSubscriptionValid: boolean;
}): {
  effectiveEntitlements: Record<string, EffectiveFeatureAccess>;
  effectiveScreens: Record<ScreenKey, AccessMode>;
  effectiveFeatures: Record<FeatureKey, AccessMode>;
} {
  const {
    registry,
    screenPermissions,
    featurePermissions,
    quotas,
    instituteRestrictions,
    appVersion,
    isSubscriptionValid,
  } = params;

  const effectiveEntitlements: Record<string, EffectiveFeatureAccess> = {};
  const effectiveScreens = { ...screenPermissions };
  const effectiveFeatures = { ...featurePermissions };

  for (const def of registry) {
    const id = def.feature_id;
    const planAllowed: AccessMode =
      def.feature_type === 'screen'
        ? (screenPermissions[id as ScreenKey] ?? 'locked')
        : (featurePermissions[id as FeatureKey] ?? 'locked');

    const globallyEnabled = def.enabled !== false;
    const instRest = instituteRestrictions
      ? normalizeInstituteRestriction(instituteRestrictions[id])
      : { restricted: false };

    let effectiveAccess: AccessMode = planAllowed;
    let restrictionReason: string | null = null;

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
    } else if (planAllowed === 'read_only') {
      restrictionReason = isSubscriptionValid ? 'plan_read_only' : 'subscription_read_only';
    }

    if (def.feature_type === 'screen' && (SCREEN_KEYS as readonly string[]).includes(id)) {
      effectiveScreens[id as ScreenKey] = effectiveAccess;
    } else if (def.feature_type === 'feature' && (FEATURE_KEYS as readonly string[]).includes(id)) {
      effectiveFeatures[id as FeatureKey] = effectiveAccess;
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

