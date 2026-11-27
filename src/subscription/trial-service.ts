import { DEFAULT_TRIAL_DAYS } from '../config';
import { FirestoreClient } from '../firebase/firestore';
import { resolveTrialPlan } from './plans';
import { AppError, ConflictError, ForbiddenError, NotFoundError } from '../utils/errors';
import { addDays, nowIso, nowUtc } from '../utils/dates';

async function sha256Hex(input: string): Promise<string> {
  const bytes = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export class TrialService {
  private firestore: FirestoreClient;

  constructor(firestore: FirestoreClient) {
    this.firestore = firestore;
  }

  async startAutomaticTrial(
    instituteId: string,
    userUid: string,
    userEmail?: string
  ) {
    const institute = await this.firestore.getDocument<{
      id?: string;
      name?: string;
      email?: string;
      ownerUid?: string;
      trialUsed?: boolean;
      subscriptionStatus?: string;
      trialStartedAt?: string;
      trialEndsAt?: string;
      licenseKey?: string;
      planTier?: string;
    }>(`institutes/${instituteId}`);

    if (!institute) {
      throw new NotFoundError(`Institute ${instituteId} not found`);
    }

    // Authorization: User must be institute owner or matching UID
    const ownerUid = institute.ownerUid || institute.id;
    if (ownerUid && ownerUid !== userUid && instituteId !== userUid) {
      throw new ForbiddenError('You are not authorized to activate a trial for this institute');
    }

    if (institute.subscriptionStatus === 'active') {
      throw new ConflictError('Institute already has an active paid subscription');
    }

    if (institute.subscriptionStatus === 'revoked') {
      throw new ForbiddenError('Subscription access has been revoked for this institute');
    }

    // Resolve normalized email claim to prevent repeat trials via account deletion/re-registration
    const rawEmail = (userEmail || institute.email || '').trim().toLowerCase();
    const emailHash = rawEmail ? await sha256Hex(rawEmail) : null;
    if (emailHash) {
      const existingEmailClaim = await this.firestore
        .getDocument<{ instituteId?: string }>(`trial_claims_email/${emailHash}`)
        .catch(() => null);
      if (existingEmailClaim && existingEmailClaim.instituteId !== instituteId) {
        await this.firestore.setDocument(`institutes/${instituteId}`, {
          trialUsed: true,
          updatedAt: nowIso(),
        });
        throw new ConflictError('Trial has already been consumed for this email address');
      }
    }

    // Fast check: if institute record already marks trialUsed
    if (institute.trialUsed === true) {
      if (institute.trialEndsAt && new Date(institute.trialEndsAt).getTime() > Date.now()) {
        return {
          success: true,
          instituteId,
          planId: institute.planTier || '',
          trialEndsAt: institute.trialEndsAt,
          durationDays: DEFAULT_TRIAL_DAYS,
          licenseKey: institute.licenseKey || `LIC-TRIAL-${instituteId.substring(0, 8).toUpperCase()}`,
          status: 'trial',
          isExisting: true,
        };
      }
      throw new ConflictError('Trial has already been consumed for this institute');
    }

    // Check deterministic trial document
    const existingTrialDoc = await this.firestore.getDocument<{
      trialId?: string;
      planId?: string;
      startAt?: string;
      endAt?: string;
      licenseKey?: string;
    }>(`subscription_trials/${instituteId}`);

    if (existingTrialDoc) {
      if (existingTrialDoc.endAt && new Date(existingTrialDoc.endAt).getTime() > Date.now()) {
        return {
          success: true,
          instituteId,
          planId: existingTrialDoc.planId || institute.planTier || '',
          trialEndsAt: existingTrialDoc.endAt,
          durationDays: DEFAULT_TRIAL_DAYS,
          licenseKey: existingTrialDoc.licenseKey || institute.licenseKey || `LIC-TRIAL-${instituteId.substring(0, 8).toUpperCase()}`,
          status: 'trial',
          isExisting: true,
        };
      }
      throw new ConflictError('Trial has already been consumed for this institute');
    }

    // Resolve dynamic trial plan from database catalog (no hardcoded plan ID)
    const trialPlan = await resolveTrialPlan(this.firestore);
    const startAt = nowUtc();
    const endAt = addDays(startAt, DEFAULT_TRIAL_DAYS);
    const licenseKey = `LIC-TRIAL-${instituteId.substring(0, 8).toUpperCase()}-${Date.now().toString().slice(-4)}`;

    const writes: Array<{
      update: { name: string; fields: Record<string, unknown>; updateMask?: string[] };
      currentDocument?: { exists?: boolean };
    }> = [
      {
        currentDocument: { exists: false },
        update: {
          name: `subscription_trials/${instituteId}`,
          fields: {
            trialId: `trial_${instituteId}`,
            instituteId,
            planId: trialPlan.id,
            planVersion: trialPlan.version,
            planSnapshot: trialPlan,
            durationDays: DEFAULT_TRIAL_DAYS,
            startAt: startAt.toISOString(),
            endAt: endAt.toISOString(),
            licenseKey,
            grantedBy: 'system_automatic',
            reason: 'Initial 7-day institute registration trial',
            createdAt: nowIso(),
          },
        },
      },
      {
        update: {
          name: `institutes/${instituteId}`,
          fields: {
            trialUsed: true,
            trialStartedAt: startAt.toISOString(),
            trialEndsAt: endAt.toISOString(),
            subscriptionStatus: 'trial',
            planTier: trialPlan.id,
            licenseKey,
            updatedAt: nowIso(),
          },
          updateMask: [
            'trialUsed',
            'trialStartedAt',
            'trialEndsAt',
            'subscriptionStatus',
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
            planId: trialPlan.id,
            planVersion: trialPlan.version,
            status: 'trial',
            isTrial: true,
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
            action: 'TRIAL_STARTED_AUTOMATIC',
            instituteId,
            performedBy: userUid,
            oldValue: institute.subscriptionStatus || 'none',
            newValue: `trial_${trialPlan.id}`,
            reason: '7-day automated trial activation',
            timestamp: nowIso(),
          },
        },
      },
    ];

    if (emailHash) {
      writes.push({
        currentDocument: { exists: false },
        update: {
          name: `trial_claims_email/${emailHash}`,
          fields: {
            instituteId,
            emailHash,
            claimedAt: nowIso(),
          },
        },
      });
    }

    try {
      await this.firestore.commitBatchWrites(writes);
    } catch (err: unknown) {
      const errMsg = err instanceof Error ? err.message : String(err);
      if (
        errMsg.includes('already exists') ||
        errMsg.includes('ALREADY_EXISTS') ||
        errMsg.includes('FAILED_PRECONDITION')
      ) {
        const createdTrial = await this.firestore.getDocument<{
          trialId?: string;
          planId?: string;
          startAt?: string;
          endAt?: string;
          licenseKey?: string;
        }>(`subscription_trials/${instituteId}`);

        if (createdTrial?.endAt && new Date(createdTrial.endAt).getTime() > Date.now()) {
          return {
            success: true,
            instituteId,
            planId: createdTrial.planId || trialPlan.id,
            trialEndsAt: createdTrial.endAt,
            durationDays: DEFAULT_TRIAL_DAYS,
            licenseKey: createdTrial.licenseKey || licenseKey,
            status: 'trial',
            isExisting: true,
          };
        }
        throw new ConflictError('Trial has already been consumed for this institute');
      }
      throw err;
    }

    return {
      success: true,
      instituteId,
      planId: trialPlan.id,
      planName: trialPlan.name,
      trialEndsAt: endAt.toISOString(),
      durationDays: DEFAULT_TRIAL_DAYS,
      licenseKey,
      status: 'trial',
    };
  }

  async grantAdminTrial(
    instituteId: string,
    durationDays: number,
    reason: string,
    adminUid: string,
    planIdOverride?: string
  ) {
    if (durationDays <= 0 || durationDays > 365) {
      throw new AppError('Trial duration must be between 1 and 365 days', 400);
    }

    const institute = await this.firestore.getDocument<{
      name?: string;
      subscriptionStatus?: string;
      trialEndsAt?: string;
    }>(`institutes/${instituteId}`);

    if (!institute) {
      throw new NotFoundError(`Institute ${instituteId} not found`);
    }

    const trialPlan = await resolveTrialPlan(this.firestore);
    const effectivePlanId = planIdOverride?.trim() || trialPlan.id;
    const startAt = nowUtc();
    const endAt = addDays(startAt, durationDays);
    const trialId = `admin_trial_${instituteId}_${Date.now()}`;
    const licenseKey = `LIC-ADMIN-${instituteId.substring(0, 8).toUpperCase()}-${Date.now().toString().slice(-4)}`;

    await this.firestore.commitBatchWrites([
      {
        update: {
          name: `subscription_trials/${trialId}`,
          fields: {
            trialId,
            instituteId,
            planId: effectivePlanId,
            durationDays,
            startAt: startAt.toISOString(),
            endAt: endAt.toISOString(),
            grantedBy: adminUid,
            reason: reason || 'Admin trial grant',
            createdAt: nowIso(),
          },
        },
      },
      {
        update: {
          name: `institutes/${instituteId}`,
          fields: {
            trialUsed: true,
            trialStartedAt: startAt.toISOString(),
            trialEndsAt: endAt.toISOString(),
            subscriptionStatus: 'trial',
            activeSubscriptionId: null,
            planTier: effectivePlanId,
            licenseKey,
            updatedAt: nowIso(),
          },
          updateMask: [
            'trialUsed',
            'trialStartedAt',
            'trialEndsAt',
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
            planId: effectivePlanId,
            status: 'trial',
            isTrial: true,
            activatedAt: startAt.toISOString(),
            validUntil: endAt.toISOString(),
            updatedAt: nowIso(),
          },
          updateMask: [
            'licenseKey',
            'planId',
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
            action: 'ADMIN_TRIAL_GRANTED',
            instituteId,
            performedBy: adminUid,
            oldValue: institute.subscriptionStatus || 'unknown',
            newValue: `trial_${durationDays}d`,
            reason: reason || 'Administrative trial grant',
            timestamp: nowIso(),
          },
        },
      },
    ]);

    return {
      success: true,
      instituteId,
      planId: effectivePlanId,
      trialEndsAt: endAt.toISOString(),
      durationDays,
      licenseKey,
      status: 'trial',
    };
  }

  async revokeSubscription(instituteId: string, reason: string, adminUid: string) {
    const institute = await this.firestore.getDocument<{
      subscriptionStatus?: string;
      activeSubscriptionId?: string | null;
    }>(`institutes/${instituteId}`);

    if (!institute) {
      throw new NotFoundError(`Institute ${instituteId} not found`);
    }

    const writes: Array<{
      update: { name: string; fields: Record<string, unknown>; updateMask?: string[] };
    }> = [
      {
        update: {
          name: `institutes/${instituteId}`,
          fields: {
            subscriptionStatus: 'revoked',
            trialUsed: true,
            updatedAt: nowIso(),
          },
          updateMask: ['subscriptionStatus', 'trialUsed', 'updatedAt'],
        },
      },
      {
        update: {
          name: `institutes/${instituteId}/license/current`,
          fields: {
            status: 'revoked',
            validUntil: nowIso(),
            updatedAt: nowIso(),
          },
          updateMask: ['status', 'validUntil', 'updatedAt'],
        },
      },
      {
        update: {
          name: `subscription_audit_logs/log_${Date.now()}`,
          fields: {
            action: 'ADMIN_SUBSCRIPTION_REVOKED',
            instituteId,
            performedBy: adminUid,
            oldValue: institute.subscriptionStatus || 'unknown',
            newValue: 'revoked',
            reason: reason || 'Administrative revocation',
            timestamp: nowIso(),
          },
        },
      },
    ];

    if (institute.activeSubscriptionId) {
      const subDoc = await this.firestore.getDocument(`subscriptions/${institute.activeSubscriptionId}`);
      if (subDoc) {
        writes.push({
          update: {
            name: `subscriptions/${institute.activeSubscriptionId}`,
            fields: {
              status: 'revoked',
              updatedAt: nowIso(),
            },
            updateMask: ['status', 'updatedAt'],
          },
        });
      }
    }

    await this.firestore.commitBatchWrites(writes);

    return {
      success: true,
      instituteId,
      status: 'revoked',
      message: 'Subscription or trial successfully revoked',
    };
  }
}
