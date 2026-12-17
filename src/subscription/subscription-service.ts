import {
  AccessMode,
  DEFAULT_DAILY_BACKUP_RESTORE_LIMIT,
  DynamicPlanDef,
  Env,
  FeatureKey,
  PlanQuotas,
  RESTRICTED_ENTITLEMENTS,
  ScreenKey,
} from '../config';
import { FirestoreClient } from '../firebase/firestore';
import {
  findPlanById,
  normalizePlanDef,
  resolveDynamicPlans,
  resolvePlanCatalogDoc,
} from './plans';
import { SignedLicenseEnvelope, signLicensePayload } from './license-signer';
import {
  EffectiveFeatureAccess,
  resolveEffectiveEntitlements,
  resolveFeatureRegistry,
} from './feature-registry';
import { isPast, nowIso, remainingDays } from '../utils/dates';
import { NotFoundError } from '../utils/errors';

export interface DailyBackupOpsSummary {
  dateKey: string;
  used: number;
  limit: number;
  remaining: number;
  resetAt: string;
}

export interface AuthoritativeSubscriptionStatus {
  instituteId: string;
  instituteName: string;
  planId: string;
  planVersion: number;
  entitlementVersion: string;
  planName: string;
  description: string;
  price: number;
  annualPrice: number;
  planPriceINR: number;
  annualPriceINR: number;
  currency: string;
  currencySymbol: string;
  durationDays: number;
  status: 'trial' | 'active' | 'expired' | 'revoked' | 'pending' | 'cancelled' | 'unsubscribed';
  accountStatus?: string;
  revokedReason?: string | null;
  cancellationReason?: string | null;
  revokedAt?: string | null;
  cancelledAt?: string | null;
  isTrial: boolean;
  isValid: boolean;
  startAt: string | null;
  endAt: string | null;
  validUntil: string | null;
  remainingDays: number;
  trialEligible: boolean;
  trialUsed: boolean;
  licenseKey: string | null;
  quotas: PlanQuotas;
  screenPermissions: Record<ScreenKey, AccessMode>;
  featurePermissions: Record<FeatureKey, AccessMode>;
  effectiveEntitlements: Record<string, EffectiveFeatureAccess>;
  features: string[];
  serverTimestamp: number;
  verifiedAt: string;
  verifiedCalendarDay: string;
  nextVerificationAt: string;
  dailyBackupOps: DailyBackupOpsSummary;
  signedLicense: SignedLicenseEnvelope;
}

export class SubscriptionService {
  private firestore: FirestoreClient;
  private env?: Env;

  constructor(firestore: FirestoreClient, env?: Env) {
    this.firestore = firestore;
    this.env = env;
  }

  async getSubscriptionStatus(
    instituteId: string,
    appVersion?: string | null
  ): Promise<AuthoritativeSubscriptionStatus> {
    // Parallelize independent Firestore reads for performance
    const [
      institute,
      trialDoc,
      activeSubDoc,
      currentLicenseDoc,
    ] = await Promise.all([
      this.firestore.getDocument<{
        name?: string;
        email?: string;
        ownerUid?: string;
        trialUsed?: boolean;
        trialStartedAt?: string;
        trialEndsAt?: string;
        subscriptionStatus?: string;
        activeSubscriptionId?: string | null;
        planTier?: string;
        licenseKey?: string;
        backupOpsDate?: string;
        backupOpsCount?: number;
        restrictedFeatures?: Record<string, unknown>;
        accountStatus?: string;
      }>(`institutes/${instituteId}`),
      this.firestore.getDocument<{ trialId?: string; planId?: string; planSnapshot?: Record<string, unknown> }>(`subscription_trials/${instituteId}`).catch(() => null),
      (async () => {
        const inst = await this.firestore.getDocument<{ activeSubscriptionId?: string | null }>(`institutes/${instituteId}`).catch(() => null);
        if (!inst?.activeSubscriptionId) return null;
        return this.firestore.getDocument<{
          planId?: string;
          status?: string;
          startAt?: string;
          endAt?: string;
          licenseKey?: string;
          revokedReason?: string;
          cancellationReason?: string;
          revokedAt?: string;
          cancelledAt?: string;
          planSnapshot?: Record<string, unknown>;
        }>(`subscriptions/${inst.activeSubscriptionId}`).catch(() => null);
      })(),
      this.firestore.getDocument<{
        planId?: string;
        status?: string;
        activatedAt?: string;
        validUntil?: string;
        licenseKey?: string;
      }>(`institutes/${instituteId}/license/current`).catch(() => null),
    ]);

    if (!institute) {
      throw new NotFoundError(`Institute with ID ${instituteId} not found`);
    }

    let trialUsed = institute.trialUsed === true;
    let status = (institute.subscriptionStatus || (trialUsed ? 'expired' : 'unsubscribed')) as
      | 'trial'
      | 'active'
      | 'expired'
      | 'revoked'
      | 'pending'
      | 'cancelled'
      | 'unsubscribed';

    let planId = institute.planTier || '';
    let startAt: string | null = null;
    let endAt: string | null = null;
    let licenseKey = institute.licenseKey || null;
    let storedPlanSnapshot: DynamicPlanDef | null = null;
    let revokedReason: string | null = null;
    let cancellationReason: string | null = null;
    let revokedAt: string | null = null;
    let cancelledAt: string | null = null;

    // Also inspect trial ledger / email claim if available to prevent repeat trial bypass
    if (!trialUsed && trialDoc) {
      trialUsed = true;
    }

    // Check active subscription record
    if (activeSubDoc) {
      planId = activeSubDoc.planId || planId;
      status = (activeSubDoc.status as AuthoritativeSubscriptionStatus['status']) || status;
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
    if (
      (!endAt || (status !== 'active' && status !== 'revoked')) &&
      status !== 'revoked' &&
      typeof this.firestore.runQuery === 'function'
    ) {
      const instSubs = await this.firestore
        .runQuery(
          'subscriptions',
          [{ field: 'instituteId', op: 'EQUAL', value: instituteId }],
          20
        )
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
          storedPlanSnapshot = normalizePlanDef(activeSub.planSnapshot as Record<string, unknown>);
        }
      }
    }

    // Fallback: Check current license doc if sub doc did not supply valid dates/plan
    if (!endAt || !planId) {
      if (currentLicenseDoc) {
        planId = currentLicenseDoc.planId || planId;
        if (currentLicenseDoc.status && status !== 'revoked') {
          status = currentLicenseDoc.status as AuthoritativeSubscriptionStatus['status'];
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
        if (trialDoc?.planId) planId = trialDoc.planId;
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
      } else if (status === 'trial' || status === 'active') {
        isValid = true;
      }
    } else {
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
    const livePlan =
      (storedPlanSnapshot && storedPlanSnapshot.id.toLowerCase() === planId.toLowerCase()
        ? storedPlanSnapshot
        : null) ||
      catalogPlan ||
      storedPlanSnapshot;

    const nowDate = new Date();
    const y = nowDate.getUTCFullYear();
    const m = String(nowDate.getUTCMonth() + 1).padStart(2, '0');
    const d = String(nowDate.getUTCDate()).padStart(2, '0');
    const verifiedCalendarDay = `${y}-${m}-${d}`;
    const nextMidnight = new Date(
      Date.UTC(y, nowDate.getUTCMonth(), nowDate.getUTCDate() + 1, 0, 0, 0, 0)
    );
    const nextVerificationAt = nextMidnight.toISOString();

    const resolvedQuotas: PlanQuotas = isValid && livePlan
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
    const {
      effectiveEntitlements,
      effectiveScreens: resolvedScreens,
      effectiveFeatures: resolvedFeatures,
    } = resolveEffectiveEntitlements({
      registry: featureRegistry,
      screenPermissions: baseScreens,
      featurePermissions: baseFeatures,
      quotas: resolvedQuotas,
      instituteRestrictions: institute.restrictedFeatures || null,
      appVersion: appVersion || null,
      isSubscriptionValid: isValid,
    });

    // Read-only daily backup/restore quota summary (NEVER increments or consumes a slot!)
    const backupLimit =
      isValid && resolvedFeatures.cloudSync === 'full' ? resolvedQuotas.dailyBackupRestoreLimit : 0;
    const backupUsed =
      institute.backupOpsDate === verifiedCalendarDay
        ? Math.max(0, Number(institute.backupOpsCount || 0))
        : 0;
    const dailyBackupOps: DailyBackupOpsSummary = {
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

    const canonicalPayload: Record<string, unknown> = {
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
