import { FirestoreClient } from '../firebase/firestore';
import { NotFoundError, AppError, ConflictError } from '../utils/errors';
import { addDays, isPast, nowIso, nowUtc } from '../utils/dates';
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
      fallbackFirst: false,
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
            status: 'trial',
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

  async createInstitute(
    input: { id: string; name: string; email: string; phone?: string },
    adminUid: string
  ) {
    const id = input.id.trim();
    const name = input.name.trim();
    const email = input.email.trim().toLowerCase();
    const phone = (input.phone || '').trim();

    if (!/^[a-zA-Z0-9_-]{3,128}$/.test(id)) {
      throw new AppError(
        'Institute ID must be 3-128 characters (letters, numbers, hyphens, or underscores)',
        400,
        'INVALID_INSTITUTE_ID'
      );
    }
    if (!name) {
      throw new AppError('Institute name is required', 400, 'INVALID_INPUT');
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      throw new AppError('Valid institute email is required', 400, 'INVALID_EMAIL');
    }

    const existing = await this.firestore.getDocument(`institutes/${id}`);
    if (existing) {
      throw new ConflictError(`Institute with ID '${id}' already exists`);
    }

    const now = nowIso();
    const docData = {
      id,
      name,
      email,
      phone,
      accountStatus: 'active',
      subscriptionStatus: 'unsubscribed',
      restrictedFeatures: {},
      createdAt: now,
      updatedAt: now,
      createdBy: adminUid,
    };

    await this.firestore.commitBatchWrites([
      {
        update: {
          name: `institutes/${id}`,
          fields: docData,
        },
        currentDocument: { exists: false },
      },
      {
        update: {
          name: `subscription_audit_logs/log_${Date.now()}_${id.slice(0, 8)}`,
          fields: {
            action: 'INSTITUTE_CREATED',
            instituteId: id,
            performedBy: adminUid,
            oldValue: 'none',
            newValue: 'active',
            reason: 'Admin institute creation',
            timestamp: now,
          },
        },
      },
    ]);

    return docData;
  }

  async updateInstituteProfile(
    instituteId: string,
    patch: { name?: string; email?: string; phone?: string },
    adminUid: string
  ) {
    const inst = await this.firestore.getDocument<{
      name?: string;
      email?: string;
      phone?: string;
    }>(`institutes/${instituteId}`);
    if (!inst) {
      throw new NotFoundError(`Institute ${instituteId} not found`);
    }

    const nextName = patch.name !== undefined ? patch.name.trim() : (inst.name || '');
    const nextEmail = patch.email !== undefined ? patch.email.trim().toLowerCase() : (inst.email || '');
    const nextPhone = patch.phone !== undefined ? patch.phone.trim() : (inst.phone || '');

    if (!nextName) {
      throw new AppError('Institute name cannot be empty', 400, 'INVALID_INPUT');
    }
    if (nextEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(nextEmail)) {
      throw new AppError('Valid institute email is required', 400, 'INVALID_EMAIL');
    }

    const now = nowIso();
    await this.firestore.commitBatchWrites([
      {
        update: {
          name: `institutes/${instituteId}`,
          fields: {
            name: nextName,
            email: nextEmail,
            phone: nextPhone,
            updatedAt: now,
            updatedBy: adminUid,
          },
          updateMask: ['name', 'email', 'phone', 'updatedAt', 'updatedBy'],
        },
      },
      {
        update: {
          name: `subscription_audit_logs/log_${Date.now()}_${instituteId.slice(0, 8)}`,
          fields: {
            action: 'INSTITUTE_UPDATED',
            instituteId,
            performedBy: adminUid,
            oldValue: JSON.stringify({ name: inst.name || '', email: inst.email || '', phone: inst.phone || '' }),
            newValue: JSON.stringify({ name: nextName, email: nextEmail, phone: nextPhone }),
            reason: 'Admin profile update',
            timestamp: now,
          },
        },
      },
    ]);

    return {
      instituteId,
      name: nextName,
      email: nextEmail,
      phone: nextPhone,
      updatedAt: now,
    };
  }

  async setInstituteLifecycleStatus(
    instituteId: string,
    targetStatus: 'active' | 'suspended' | 'archived',
    reason: string,
    adminUid: string
  ) {
    const inst = await this.firestore.getDocument<{ accountStatus?: string }>(
      `institutes/${instituteId}`
    );
    if (!inst) {
      throw new NotFoundError(`Institute ${instituteId} not found`);
    }

    const prevStatus = (inst.accountStatus || 'active').toLowerCase();
    const trimmedReason = (reason || '').trim();
    if ((targetStatus === 'suspended' || targetStatus === 'archived') && !trimmedReason) {
      throw new AppError(`Reason is required when setting institute to ${targetStatus}`, 400, 'REASON_REQUIRED');
    }

    const action =
      targetStatus === 'suspended'
        ? 'INSTITUTE_SUSPENDED'
        : targetStatus === 'archived'
          ? 'INSTITUTE_ARCHIVED'
          : prevStatus === 'archived'
            ? 'INSTITUTE_RESTORED'
            : 'INSTITUTE_REACTIVATED';

    const now = nowIso();
    await this.firestore.commitBatchWrites([
      {
        update: {
          name: `institutes/${instituteId}`,
          fields: {
            accountStatus: targetStatus,
            statusReason: trimmedReason || 'Lifecycle status updated',
            updatedAt: now,
            updatedBy: adminUid,
          },
          updateMask: ['accountStatus', 'statusReason', 'updatedAt', 'updatedBy'],
        },
      },
      {
        update: {
          name: `subscription_audit_logs/log_${Date.now()}_${instituteId.slice(0, 8)}`,
          fields: {
            action,
            instituteId,
            performedBy: adminUid,
            oldValue: prevStatus,
            newValue: targetStatus,
            reason: trimmedReason || action,
            timestamp: now,
          },
        },
      },
    ]);

    return {
      instituteId,
      previousStatus: prevStatus,
      accountStatus: targetStatus,
      updatedAt: now,
    };
  }

  async deleteInstitutePermanently(
    instituteId: string,
    confirmInstituteId: string,
    reason: string,
    adminUid: string
  ) {
    const inst = await this.firestore.getDocument<{
      activeSubscriptionId?: string | null;
      trialUsed?: boolean;
      accountStatus?: string;
    }>(`institutes/${instituteId}`);
    if (!inst) {
      throw new NotFoundError(`Institute ${instituteId} not found`);
    }

    if ((confirmInstituteId || '').trim() !== instituteId) {
      throw new AppError(
        'Confirmation failed: confirmInstituteId must exactly match target instituteId',
        400,
        'CONFIRMATION_MISMATCH'
      );
    }
    const trimmedReason = (reason || '').trim();
    if (!trimmedReason) {
      throw new AppError('Deletion reason is required', 400, 'REASON_REQUIRED');
    }

    const [subs, payments, trials, audits] = await Promise.all([
      this.firestore.runQuery('subscriptions', [{ field: 'instituteId', op: 'EQUAL', value: instituteId }], 5),
      this.firestore.runQuery('subscription_payments', [{ field: 'instituteId', op: 'EQUAL', value: instituteId }], 5),
      this.firestore.runQuery('subscription_trials', [{ field: 'instituteId', op: 'EQUAL', value: instituteId }], 5),
      this.firestore.runQuery('subscription_audit_logs', [{ field: 'instituteId', op: 'EQUAL', value: instituteId }], 5),
    ]);

    const blockers: string[] = [];
    if (subs.length > 0 || inst.activeSubscriptionId) blockers.push(`${subs.length || 1} subscription(s)`);
    if (payments.length > 0) blockers.push(`${payments.length} payment record(s)`);
    if (trials.length > 0 || inst.trialUsed) blockers.push(`${trials.length || 1} trial record(s)`);
    if (audits.length > 0) blockers.push(`${audits.length} audit log(s)`);

    const now = nowIso();
    if (blockers.length > 0) {
      await this.firestore.setDocument(
        `subscription_audit_logs/log_${Date.now()}_blk`,
        {
          action: 'INSTITUTE_DELETE_BLOCKED',
          instituteId,
          performedBy: adminUid,
          oldValue: inst.accountStatus || 'active',
          newValue: 'blocked',
          reason: `${trimmedReason} | Blocked by: ${blockers.join(', ')}`,
          timestamp: now,
        }
      ).catch(() => {});

      throw new ConflictError(
        `Cannot permanently delete institute '${instituteId}': ${blockers.join(', ')} exist for financial/audit retention. Archive the institute instead.`
      );
    }

    await this.firestore.commitBatchWrites([
      {
        delete: `institutes/${instituteId}`,
      },
      {
        update: {
          name: `subscription_audit_logs/log_${Date.now()}_del`,
          fields: {
            action: 'INSTITUTE_DELETED',
            instituteId,
            performedBy: adminUid,
            oldValue: inst.accountStatus || 'active',
            newValue: 'deleted',
            reason: trimmedReason,
            timestamp: now,
          },
        },
      },
    ]);

    return { deleted: true, instituteId };
  }

  async listPayments(instituteId?: string, limit = 200) {
    const filters = instituteId
      ? [{ field: 'instituteId', op: 'EQUAL' as const, value: instituteId }]
      : [];
    const [payments, orders] = await Promise.all([
      this.firestore.runQuery('subscription_payments', filters, limit).catch(() => []),
      this.firestore.runQuery('subscription_orders', filters, limit).catch(() => []),
    ]);

    const seenOrders = new Set<string>();
    const combined: Array<Record<string, unknown>> = [];

    for (const p of payments) {
      if (typeof p.orderId === 'string') seenOrders.add(p.orderId);
      combined.push({
        id: p._id || p.paymentId || '',
        paymentId: p.paymentId || p._id || '',
        orderId: p.orderId || '',
        instituteId: p.instituteId || '',
        subscriptionId: p.subscriptionId || null,
        planId: p.planId || '',
        amount: p.amount ?? p.amountINR ?? 0,
        currency: p.currency || 'INR',
        status: p.status || 'verified',
        verified: true,
        webhookProcessed: Boolean(p.webhookProcessed || p.source === 'webhook'),
        failureReason: p.failureReason || null,
        refundStatus: p.refundStatus || 'none',
        refundId: p.refundId || null,
        createdAt: p.createdAt || p.verifiedAt || null,
      });
    }

    for (const o of orders) {
      const oid = String(o.orderId || o._id || '');
      if (oid && seenOrders.has(oid)) continue;
      combined.push({
        id: oid,
        paymentId: o.paymentId || null,
        orderId: oid,
        instituteId: o.instituteId || '',
        subscriptionId: o.subscriptionId || null,
        planId: o.planId || '',
        amount: o.amount ?? o.expectedAmount ?? 0,
        currency: o.currency || 'INR',
        status: o.status || 'pending',
        verified: o.status === 'paid' || o.status === 'verified',
        webhookProcessed: Boolean(o.webhookProcessed),
        failureReason: o.failureReason || null,
        refundStatus: o.refundStatus || 'none',
        refundId: o.refundId || null,
        createdAt: o.createdAt || null,
      });
    }

    return combined;
  }

  async listTrials(instituteId?: string, limit = 200) {
    const filters = instituteId
      ? [{ field: 'instituteId', op: 'EQUAL' as const, value: instituteId }]
      : [];
    return this.firestore.runQuery('subscription_trials', filters, limit);
  }

  async cancelSubscription(subscriptionId: string, reason: string, adminUid: string) {
    const trimmedReason = (reason || '').trim();
    if (!trimmedReason) {
      throw new AppError('Cancellation reason is required', 400, 'REASON_REQUIRED');
    }
    const sub = await this.firestore.getDocument<{
      instituteId?: string;
      status?: string;
    }>(`subscriptions/${subscriptionId}`);
    if (!sub || !sub.instituteId) {
      throw new NotFoundError(`Subscription ${subscriptionId} not found`);
    }

    const now = nowIso();
    await this.firestore.commitBatchWrites([
      {
        update: {
          name: `subscriptions/${subscriptionId}`,
          fields: {
            status: 'cancelled',
            cancelledAt: now,
            cancelReason: trimmedReason,
            updatedAt: now,
          },
          updateMask: ['status', 'cancelledAt', 'cancelReason', 'updatedAt'],
        },
      },
      {
        update: {
          name: `institutes/${sub.instituteId}`,
          fields: { subscriptionStatus: 'cancelled', updatedAt: now },
          updateMask: ['subscriptionStatus', 'updatedAt'],
        },
      },
      {
        update: {
          name: `institutes/${sub.instituteId}/license/current`,
          fields: { status: 'cancelled', updatedAt: now },
          updateMask: ['status', 'updatedAt'],
        },
      },
      {
        update: {
          name: `subscription_audit_logs/log_${Date.now()}_can`,
          fields: {
            action: 'ADMIN_SUBSCRIPTION_CANCELLED',
            instituteId: sub.instituteId,
            subscriptionId,
            performedBy: adminUid,
            oldValue: sub.status || 'unknown',
            newValue: 'cancelled',
            reason: trimmedReason,
            timestamp: now,
          },
        },
      },
    ]);

    return { success: true, subscriptionId, instituteId: sub.instituteId, status: 'cancelled' };
  }

  async restoreSubscription(subscriptionId: string, reason: string, adminUid: string) {
    const trimmedReason = (reason || '').trim();
    if (!trimmedReason) {
      throw new AppError('Restoration reason is required', 400, 'REASON_REQUIRED');
    }
    const sub = await this.firestore.getDocument<{
      instituteId?: string;
      status?: string;
      endAt?: string;
      isTrial?: boolean;
    }>(`subscriptions/${subscriptionId}`);
    if (!sub || !sub.instituteId) {
      throw new NotFoundError(`Subscription ${subscriptionId} not found`);
    }
    if (!sub.endAt || isPast(new Date(sub.endAt))) {
      throw new ConflictError(
        'Cannot restore an expired subscription. Payment or valid extension is required.'
      );
    }

    const nextStatus = sub.isTrial ? 'trial' : 'active';
    const now = nowIso();
    await this.firestore.commitBatchWrites([
      {
        update: {
          name: `subscriptions/${subscriptionId}`,
          fields: { status: nextStatus, updatedAt: now },
          updateMask: ['status', 'updatedAt'],
        },
      },
      {
        update: {
          name: `institutes/${sub.instituteId}`,
          fields: {
            subscriptionStatus: nextStatus,
            activeSubscriptionId: subscriptionId,
            updatedAt: now,
          },
          updateMask: ['subscriptionStatus', 'activeSubscriptionId', 'updatedAt'],
        },
      },
      {
        update: {
          name: `institutes/${sub.instituteId}/license/current`,
          fields: { status: nextStatus, updatedAt: now },
          updateMask: ['status', 'updatedAt'],
        },
      },
      {
        update: {
          name: `subscription_audit_logs/log_${Date.now()}_rst`,
          fields: {
            action: 'ADMIN_SUBSCRIPTION_RESTORED',
            instituteId: sub.instituteId,
            subscriptionId,
            performedBy: adminUid,
            oldValue: sub.status || 'unknown',
            newValue: nextStatus,
            reason: trimmedReason,
            timestamp: now,
          },
        },
      },
    ]);

    return { success: true, subscriptionId, instituteId: sub.instituteId, status: nextStatus };
  }

  async reconcilePayment(orderOrPaymentId: string, note: string, adminUid: string) {
    const trimmedNote = (note || '').trim();
    if (!trimmedNote) {
      throw new AppError('Reconciliation note is required', 400, 'REASON_REQUIRED');
    }

    const orderDoc = await this.firestore
      .getDocument<{ instituteId?: string; status?: string }>(`subscription_orders/${orderOrPaymentId}`)
      .catch(() => null);
    const payDoc = orderDoc
      ? null
      : await this.firestore
          .getDocument<{ instituteId?: string; status?: string }>(`subscription_payments/${orderOrPaymentId}`)
          .catch(() => null);

    const record = orderDoc || payDoc;
    if (!record) {
      throw new NotFoundError(`Payment or order '${orderOrPaymentId}' not found`);
    }

    const now = nowIso();
    await this.firestore.setDocument(`subscription_audit_logs/log_${Date.now()}_pay`, {
      action: 'ADMIN_PAYMENT_RECONCILED',
      instituteId: record.instituteId || 'unknown',
      targetId: orderOrPaymentId,
      performedBy: adminUid,
      oldValue: record.status || 'unknown',
      newValue: record.status || 'unknown',
      reason: trimmedNote,
      timestamp: now,
    });

    return {
      success: true,
      targetId: orderOrPaymentId,
      status: record.status || 'unknown',
      note: trimmedNote,
    };
  }
}

