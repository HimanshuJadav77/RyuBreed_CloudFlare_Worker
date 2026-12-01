import { DEFAULT_DAILY_BACKUP_RESTORE_LIMIT, Env } from '../config';
import { FirestoreClient } from '../firebase/firestore';
import { SubscriptionService } from './subscription-service';
import { AppError, ForbiddenError } from '../utils/errors';
import { nowIso, nowUtc } from '../utils/dates';

export type BackupOperationType = 'backup' | 'restore';

export interface BackupQuotaStatus {
  dateKey: string;
  used: number;
  limit: number;
  remaining: number;
  resetAt: string;
  canOperate: boolean;
}

export interface BackupAuthorizeResult extends BackupQuotaStatus {
  authorized: true;
  operation: BackupOperationType;
  requestId: string;
  idempotentReplay?: boolean;
}

export function getUtcDateKeyAndReset(now: Date = nowUtc()): {
  dateKey: string;
  resetAt: string;
} {
  const y = now.getUTCFullYear();
  const m = String(now.getUTCMonth() + 1).padStart(2, '0');
  const d = String(now.getUTCDate()).padStart(2, '0');
  const nextMidnight = new Date(Date.UTC(y, now.getUTCMonth(), now.getUTCDate() + 1, 0, 0, 0, 0));
  return {
    dateKey: `${y}-${m}-${d}`,
    resetAt: nextMidnight.toISOString(),
  };
}

export class BackupQuotaService {
  private firestore: FirestoreClient;
  private env?: Env;

  constructor(firestore: FirestoreClient, env?: Env) {
    this.firestore = firestore;
    this.env = env;
  }

  private resolveConfiguredDefaultLimit(): number {
    const raw = Number(this.env?.DEFAULT_BACKUP_RESTORE_DAILY_LIMIT ?? DEFAULT_DAILY_BACKUP_RESTORE_LIMIT);
    return Number.isFinite(raw) && raw > 0 ? Math.floor(raw) : DEFAULT_DAILY_BACKUP_RESTORE_LIMIT;
  }

  /**
   * Reads the current daily backup/restore quota without consuming a slot.
   */
  async getQuotaStatus(instituteId: string): Promise<BackupQuotaStatus> {
    const subService = new SubscriptionService(this.firestore, this.env);
    const status = await subService.getSubscriptionStatus(instituteId);
    const { dateKey, resetAt } = getUtcDateKeyAndReset();

    const planLimit =
      status.quotas?.dailyBackupRestoreLimit ?? this.resolveConfiguredDefaultLimit();
    const isUnlimited = planLimit < 0 || planLimit >= 999999;
    const limit = status.isValid && status.featurePermissions.cloudSync === 'full'
        ? (isUnlimited ? 999999 : Math.max(0, planLimit))
        : 0;

    const instDoc = await this.firestore.getDocument<{
      backupOpsDate?: string;
      backupOpsCount?: number;
    }>(`institutes/${instituteId}`);

    const rawUsed =
      instDoc && instDoc.backupOpsDate === dateKey
        ? Math.max(0, Number(instDoc.backupOpsCount || 0))
        : 0;

    const remaining = Math.max(0, limit - rawUsed);
    return {
      dateKey,
      used: rawUsed,
      limit,
      remaining,
      resetAt,
      canOperate: status.isValid && status.featurePermissions.cloudSync === 'full' && remaining > 0,
    };
  }

  /**
   * Authorizes and atomically consumes 1 combined daily backup/restore slot
   * using optimistic concurrency control (`currentDocument.updateTime`) + requestId idempotency.
   */
  async authorizeOperation(
    instituteId: string,
    operation: BackupOperationType,
    requestId: string
  ): Promise<BackupAuthorizeResult> {
    if (operation !== 'backup' && operation !== 'restore') {
      throw new AppError("operation must be 'backup' or 'restore'", 400, 'INVALID_OPERATION');
    }
    const trimmedReqId = requestId.trim();
    if (!trimmedReqId || trimmedReqId.length < 4 || trimmedReqId.length > 128) {
      throw new AppError('Valid requestId (4-128 chars) is required', 400, 'INVALID_REQUEST_ID');
    }

    // 1. Validate subscription and cloudSync entitlement first (consumes ZERO slots on rejection)
    const subService = new SubscriptionService(this.firestore, this.env);
    const status = await subService.getSubscriptionStatus(instituteId);

    if (!status.isValid || status.featurePermissions.cloudSync !== 'full') {
      throw new ForbiddenError(
        'Cloud backup and restore require an active subscription or trial with Cloud Sync enabled.'
      );
    }

    const planLimit =
      status.quotas?.dailyBackupRestoreLimit ?? this.resolveConfiguredDefaultLimit();
    const isUnlimited = planLimit < 0 || planLimit >= 999999;
    const limit = isUnlimited ? 999999 : Math.max(0, planLimit);
    if (limit <= 0) {
      throw new ForbiddenError('Cloud backup/restore is not included in your current plan.');
    }

    const { dateKey, resetAt } = getUtcDateKeyAndReset();
    const usageDocPath = `institutes/${instituteId}/usage/backup_${dateKey}`;
    const idempDocPath = `institutes/${instituteId}/backup_ops_log/${trimmedReqId}`;

    // 2. Idempotency check so network retries of the SAME logical backup/restore don't double-charge
    const existingOp = await this.firestore.getDocument<{
      dateKey?: string;
      used?: number;
      limit?: number;
      remaining?: number;
      resetAt?: string;
      operation?: BackupOperationType;
    }>(idempDocPath);

    if (existingOp && existingOp.dateKey === dateKey) {
      return {
        authorized: true,
        operation: existingOp.operation || operation,
        requestId: trimmedReqId,
        dateKey,
        used: existingOp.used ?? 1,
        limit: existingOp.limit ?? limit,
        remaining: existingOp.remaining ?? Math.max(0, limit - (existingOp.used ?? 1)),
        resetAt: existingOp.resetAt || resetAt,
        canOperate: (existingOp.remaining ?? 0) > 0,
        idempotentReplay: true,
      };
    }

    // 3. Atomic increment loop with optimistic concurrency control (up to 4 retries)
    for (let attempt = 0; attempt < 4; attempt++) {
      const [instDoc, usageDoc] = await Promise.all([
        this.firestore.getDocument<{
          _updateTime?: string;
          backupOpsDate?: string;
          backupOpsCount?: number;
        }>(`institutes/${instituteId}`),
        this.firestore.getDocument<{
          _updateTime?: string;
          count?: number;
          dateKey?: string;
        }>(usageDocPath),
      ]);

      const currentFromUsage = usageDoc ? Number(usageDoc.count || 0) : null;
      const currentFromInst =
        instDoc && instDoc.backupOpsDate === dateKey ? Number(instDoc.backupOpsCount || 0) : 0;
      const currentUsed = Math.max(0, currentFromUsage ?? currentFromInst);

      if (currentUsed >= limit) {
        throw new AppError(
          `Daily cloud backup/restore limit reached (${limit}/${limit}). Next reset at ${resetAt}.`,
          429,
          'BACKUP_DAILY_LIMIT_REACHED'
        );
      }

      const nextUsed = currentUsed + 1;
      const remaining = Math.max(0, limit - nextUsed);

      const writes: Array<{
        update: { name: string; fields: Record<string, unknown>; updateMask?: string[] };
        currentDocument?: { exists?: boolean; updateTime?: string };
      }> = [
          {
            currentDocument: usageDoc?._updateTime
              ? { updateTime: usageDoc._updateTime }
              : { exists: false },
            update: {
              name: usageDocPath,
              fields: {
                dateKey,
                count: nextUsed,
                limit,
                lastOperation: operation,
                lastRequestId: trimmedReqId,
                updatedAt: nowIso(),
              },
            },
          },
          {
            ...(instDoc?._updateTime ? { currentDocument: { updateTime: instDoc._updateTime } } : {}),
            update: {
              name: `institutes/${instituteId}`,
              fields: {
                backupOpsDate: dateKey,
                backupOpsCount: nextUsed,
                backupOpsLimit: limit,
                updatedAt: nowIso(),
              },
              updateMask: ['backupOpsDate', 'backupOpsCount', 'backupOpsLimit', 'updatedAt'],
            },
          },
          {
            currentDocument: { exists: false },
            update: {
              name: idempDocPath,
              fields: {
                requestId: trimmedReqId,
                operation,
                dateKey,
                used: nextUsed,
                limit,
                remaining,
                resetAt,
                createdAt: nowIso(),
              },
            },
          },
        ];

      try {
        await this.firestore.commitBatchWrites(writes);
        return {
          authorized: true,
          operation,
          requestId: trimmedReqId,
          dateKey,
          used: nextUsed,
          limit,
          remaining,
          resetAt,
          canOperate: remaining > 0,
        };
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : String(err);
        const isConflict =
          msg.includes('FAILED_PRECONDITION') ||
          msg.includes('ALREADY_EXISTS') ||
          msg.includes('ABORTED') ||
          msg.includes('409') ||
          msg.includes('412');
        if (isConflict && attempt < 3) {
          // Check idempotency again in case a duplicate concurrent request succeeded
          const replay = await this.firestore.getDocument<{
            dateKey?: string;
            used?: number;
            limit?: number;
            remaining?: number;
            resetAt?: string;
            operation?: BackupOperationType;
          }>(idempDocPath);
          if (replay && replay.dateKey === dateKey) {
            return {
              authorized: true,
              operation: replay.operation || operation,
              requestId: trimmedReqId,
              dateKey,
              used: replay.used ?? 1,
              limit: replay.limit ?? limit,
              remaining: replay.remaining ?? 0,
              resetAt: replay.resetAt || resetAt,
              canOperate: (replay.remaining ?? 0) > 0,
              idempotentReplay: true,
            };
          }
          continue;
        }
        throw err;
      }
    }

    throw new AppError('Could not reserve daily backup operation slot due to contention', 409, 'CONTENTION');
  }
}

