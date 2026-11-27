import { FirestoreClient } from '../firebase/firestore';
import { NotFoundError, AppError } from '../utils/errors';
import { addDays, nowIso, nowUtc } from '../utils/dates';
import { findPlanById, resolveDynamicPlans } from '../subscription/plans';

export class AdminService {
  private firestore: FirestoreClient;

  constructor(firestore: FirestoreClient) {
    this.firestore = firestore;
  }

  async listInstitutes(queryText?: string, limit = 200) {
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

  async listSubscriptions(statusFilter?: string, limit = 200) {
    const filters = statusFilter && statusFilter !== 'all'
      ? [{ field: 'status', op: 'EQUAL' as const, value: statusFilter }]
      : [];
    return this.firestore.runQuery('subscriptions', filters, limit);
  }

  async getSubscription(subscriptionId: string) {
    const sub = await this.firestore.getDocument(`subscriptions/${subscriptionId}`);
    if (!sub) {
      throw new NotFoundError(`Subscription ${subscriptionId} not found`);
    }
    return sub;
  }

  async activateSubscription(
    instituteId: string,
    planTier: string,
    durationMonths: number,
    reason: string,
    adminUid: string,
    durationDaysOverride?: number
  ) {
    if (
      (durationDaysOverride !== undefined && (durationDaysOverride < 1 || durationDaysOverride > 3650)) ||
      (durationDaysOverride === undefined && (durationMonths < 1 || durationMonths > 60))
    ) {
      throw new AppError('Duration must be between 1 and 60 months (or 1-3650 days)', 400, 'INVALID_INPUT');
    }

    const institute = await this.firestore.getDocument<{
      name?: string;
      subscriptionStatus?: string;
    }>(`institutes/${instituteId}`);

    if (!institute) {
      throw new NotFoundError(`Institute ${instituteId} not found`);
    }

    const plans = await resolveDynamicPlans(this.firestore, {
      includeArchived: false,
      includeInactive: true,
    });
    const matchedPlan = findPlanById(plans, planTier, {
      allowInactiveOrArchived: true,
      fallbackFirst: true,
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

  async extendSubscription(subscriptionId: string, days: number, reason: string, adminUid: string) {
    if (days <= 0 || days > 365) {
      throw new AppError('Extension days must be between 1 and 365', 400);
    }

    const sub = await this.firestore.getDocument<{
      instituteId?: string;
      endAt?: string;
      status?: string;
    }>(`subscriptions/${subscriptionId}`);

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
    const institute = await this.firestore.getDocument<{
      trialEndsAt?: string;
      subscriptionStatus?: string;
    }>(`institutes/${trialInstId}`);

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
            status: 'active',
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
}

