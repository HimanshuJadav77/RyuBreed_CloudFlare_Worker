import { DEFAULT_DAILY_BACKUP_RESTORE_LIMIT } from '../config';
import { FirestoreClient } from '../firebase/firestore';
import { AppError } from '../utils/errors';
import { nowIso } from '../utils/dates';
import { isValidSemver } from './feature-registry';

export interface AppConfigDoc {
  minimumSupportedAppVersion: string;
  latestRecommendedAppVersion: string;
  forceUpdate: boolean;
  maintenanceMode: boolean;
  maintenanceMessage: string;
  supportEmail: string;
  supportPhone: string;
  supportWhatsapp: string;
  helpUrl: string;
  defaultDailyBackupLimit: number;
  backupRetentionDays: number;
  essentialMaintenanceRoutes: readonly string[];
  updatedAt?: string;
  updatedBy?: string;
}

export const ESSENTIAL_MAINTENANCE_ROUTES = ['/profile', '/subscription', '/settings'] as const;

export const REGISTERED_APP_CONFIG_KEYS = new Set([
  'minimumSupportedAppVersion',
  'latestRecommendedAppVersion',
  'forceUpdate',
  'maintenanceMode',
  'maintenanceMessage',
  'supportEmail',
  'supportPhone',
  'supportWhatsapp',
  'helpUrl',
  'defaultDailyBackupLimit',
  'backupRetentionDays',
]);

export const DEFAULT_APP_CONFIG: AppConfigDoc = {
  minimumSupportedAppVersion: '1.0.0',
  latestRecommendedAppVersion: '1.0.0',
  forceUpdate: false,
  maintenanceMode: false,
  maintenanceMessage: '',
  supportEmail: '',
  supportPhone: '',
  supportWhatsapp: '',
  helpUrl: '',
  defaultDailyBackupLimit: DEFAULT_DAILY_BACKUP_RESTORE_LIMIT,
  backupRetentionDays: 90,
  essentialMaintenanceRoutes: ESSENTIAL_MAINTENANCE_ROUTES,
};

function isValidHttpUrl(val: string): boolean {
  try {
    const parsed = new URL(val);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export async function resolveAppConfig(firestore?: FirestoreClient): Promise<AppConfigDoc> {
  if (!firestore) return { ...DEFAULT_APP_CONFIG };
  try {
    const doc = await firestore.getDocument<Partial<AppConfigDoc>>('system_config/app_config');
    if (!doc) return { ...DEFAULT_APP_CONFIG };
    return {
      minimumSupportedAppVersion:
        typeof doc.minimumSupportedAppVersion === 'string' && isValidSemver(doc.minimumSupportedAppVersion)
          ? doc.minimumSupportedAppVersion
          : DEFAULT_APP_CONFIG.minimumSupportedAppVersion,
      latestRecommendedAppVersion:
        typeof doc.latestRecommendedAppVersion === 'string' && isValidSemver(doc.latestRecommendedAppVersion)
          ? doc.latestRecommendedAppVersion
          : DEFAULT_APP_CONFIG.latestRecommendedAppVersion,
      forceUpdate: doc.forceUpdate === true,
      maintenanceMode: doc.maintenanceMode === true,
      maintenanceMessage: typeof doc.maintenanceMessage === 'string' ? doc.maintenanceMessage : '',
      supportEmail: typeof doc.supportEmail === 'string' ? doc.supportEmail : '',
      supportPhone: typeof doc.supportPhone === 'string' ? doc.supportPhone : '',
      supportWhatsapp: typeof doc.supportWhatsapp === 'string' ? doc.supportWhatsapp : '',
      helpUrl: typeof doc.helpUrl === 'string' ? doc.helpUrl : '',
      defaultDailyBackupLimit:
        typeof doc.defaultDailyBackupLimit === 'number' &&
        doc.defaultDailyBackupLimit >= 0 &&
        doc.defaultDailyBackupLimit <= 100
          ? Math.floor(doc.defaultDailyBackupLimit)
          : DEFAULT_APP_CONFIG.defaultDailyBackupLimit,
      backupRetentionDays:
        typeof doc.backupRetentionDays === 'number' &&
        doc.backupRetentionDays >= 7 &&
        doc.backupRetentionDays <= 3650
          ? Math.floor(doc.backupRetentionDays)
          : DEFAULT_APP_CONFIG.backupRetentionDays,
      essentialMaintenanceRoutes: ESSENTIAL_MAINTENANCE_ROUTES,
      updatedAt: doc.updatedAt,
      updatedBy: doc.updatedBy,
    };
  } catch {
    return { ...DEFAULT_APP_CONFIG };
  }
}

export async function updateAppConfig(
  firestore: FirestoreClient,
  patch: Record<string, unknown>,
  adminUid: string
): Promise<AppConfigDoc> {
  for (const key of Object.keys(patch)) {
    if (!REGISTERED_APP_CONFIG_KEYS.has(key)) {
      throw new AppError(`Unknown or disallowed app configuration key: ${key}`, 400, 'INVALID_CONFIG_KEY');
    }
  }

  const current = await resolveAppConfig(firestore);
  const next: AppConfigDoc = { ...current };

  if (patch.minimumSupportedAppVersion !== undefined) {
    if (typeof patch.minimumSupportedAppVersion !== 'string' || !isValidSemver(patch.minimumSupportedAppVersion)) {
      throw new AppError('minimumSupportedAppVersion must be semantic version X.Y.Z', 400, 'INVALID_VERSION');
    }
    next.minimumSupportedAppVersion = patch.minimumSupportedAppVersion.trim();
  }

  if (patch.latestRecommendedAppVersion !== undefined) {
    if (typeof patch.latestRecommendedAppVersion !== 'string' || !isValidSemver(patch.latestRecommendedAppVersion)) {
      throw new AppError('latestRecommendedAppVersion must be semantic version X.Y.Z', 400, 'INVALID_VERSION');
    }
    next.latestRecommendedAppVersion = patch.latestRecommendedAppVersion.trim();
  }

  if (patch.maintenanceMode !== undefined) {
    if (typeof patch.maintenanceMode !== 'boolean') {
      throw new AppError('maintenanceMode must be a boolean', 400, 'INVALID_INPUT');
    }
    next.maintenanceMode = patch.maintenanceMode;
  }

  if (patch.maintenanceMessage !== undefined) {
    if (typeof patch.maintenanceMessage !== 'string' || patch.maintenanceMessage.length > 500) {
      throw new AppError('maintenanceMessage must be a string up to 500 characters', 400, 'INVALID_INPUT');
    }
    next.maintenanceMessage = patch.maintenanceMessage.trim();
  }

  if (patch.supportEmail !== undefined) {
    if (typeof patch.supportEmail !== 'string') {
      throw new AppError('supportEmail must be a string', 400, 'INVALID_INPUT');
    }
    const em = patch.supportEmail.trim();
    if (em && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em)) {
      throw new AppError('supportEmail must be a valid email address', 400, 'INVALID_EMAIL');
    }
    next.supportEmail = em;
  }

  if (patch.supportPhone !== undefined) {
    if (typeof patch.supportPhone !== 'string' || patch.supportPhone.length > 30) {
      throw new AppError('supportPhone must be a string up to 30 characters', 400, 'INVALID_INPUT');
    }
    next.supportPhone = patch.supportPhone.trim();
  }

  if (patch.supportWhatsapp !== undefined) {
    if (typeof patch.supportWhatsapp !== 'string' || patch.supportWhatsapp.length > 30) {
      throw new AppError('supportWhatsapp must be a string up to 30 characters', 400, 'INVALID_INPUT');
    }
    next.supportWhatsapp = patch.supportWhatsapp.trim();
  }

  if (patch.forceUpdate !== undefined) {
    if (typeof patch.forceUpdate !== 'boolean') {
      throw new AppError('forceUpdate must be a boolean', 400, 'INVALID_INPUT');
    }
    next.forceUpdate = patch.forceUpdate;
  }

  if (patch.helpUrl !== undefined) {
    if (typeof patch.helpUrl !== 'string') {
      throw new AppError('helpUrl must be a string', 400, 'INVALID_INPUT');
    }
    const url = patch.helpUrl.trim();
    if (url && !isValidHttpUrl(url)) {
      throw new AppError('helpUrl must be a valid http:// or https:// URL', 400, 'INVALID_URL');
    }
    next.helpUrl = url;
  }

  if (patch.defaultDailyBackupLimit !== undefined) {
    const num = Number(patch.defaultDailyBackupLimit);
    if (!Number.isInteger(num) || num < 0 || num > 100) {
      throw new AppError('defaultDailyBackupLimit must be an integer between 0 and 100', 400, 'INVALID_QUOTA');
    }
    next.defaultDailyBackupLimit = num;
  }

  if (patch.backupRetentionDays !== undefined) {
    const days = Number(patch.backupRetentionDays);
    if (!Number.isInteger(days) || days < 7 || days > 3650) {
      throw new AppError('backupRetentionDays must be an integer between 7 and 3650', 400, 'INVALID_QUOTA');
    }
    next.backupRetentionDays = days;
  }

  const now = nowIso();
  next.updatedAt = now;
  next.updatedBy = adminUid;
  next.essentialMaintenanceRoutes = ESSENTIAL_MAINTENANCE_ROUTES;

  await firestore.setDocument('system_config/app_config', next as unknown as Record<string, unknown>);

  await firestore.setDocument(`subscription_audit_logs/log_${Date.now()}_cfg`, {
    action: 'APP_CONFIG_UPDATED',
    performedBy: adminUid,
    oldValue: JSON.stringify(current),
    newValue: JSON.stringify(next),
    reason: 'Admin updated application configuration',
    timestamp: now,
  });

  return next;
}

