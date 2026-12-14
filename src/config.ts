export interface Env {
  FIREBASE_PROJECT_ID: string;
  FIREBASE_CLIENT_EMAIL: string;
  FIREBASE_PRIVATE_KEY: string;
  FIREBASE_WEB_API_KEY?: string;

  RAZORPAY_KEY_ID?: string;
  RAZORPAY_KEY_SECRET?: string;
  RAZORPAY_WEBHOOK_SECRET?: string;

  ADMIN_ID?: string;
  ADMIN_UID?: string;
  ADMIN_BOOTSTRAP_UID?: string;
  ADMIN_API_KEY?: string;
  ADMIN_DASHBOARD_URL?: string;
  ALLOWED_ORIGINS?: string;
  PUBLIC_APP_ORIGIN?: string; // Kept for backward compatibility
  RATE_LIMIT_KV?: any;
  ENVIRONMENT?: string;
  SKIP_REVOCATION_CHECK?: boolean | string;
  REQUIRE_RATE_LIMIT_KV?: string;

  LICENSE_SIGNING_SECRET?: string;
  LICENSE_SIGNING_PRIVATE_KEY?: string;
  LICENSE_SIGNING_KEY_ID?: string;
  DEFAULT_BACKUP_RESTORE_DAILY_LIMIT?: number | string;

  SMTP_HOST?: string;
  SMTP_PORT?: number | string;
  SMTP_USER?: string;
  SMTP_PASS?: string;
  SMTP_FROM?: string;
  SMTP_USE_TLS?: boolean | string;
  OTP_HMAC_SECRET?: string;

  // Opt-in local emulator / isolation overrides (never set in production Wrangler)
  FIRESTORE_EMULATOR_HOST?: string;
  FIREBASE_AUTH_EMULATOR_HOST?: string;
  DISABLE_EXTERNAL_FCM?: string;
}

export type AccessMode = 'full' | 'read_only' | 'locked';

export const SCREEN_KEYS = [
  'dashboard',
  'students',
  'batches',
  'attendance',
  'fees',
  'academics',
  'notices',
  'reports',
  'staff',
  'scheduling',
  'settings',
] as const;

export type ScreenKey = (typeof SCREEN_KEYS)[number];

export const FEATURE_KEYS = [
  'cloudSync',
  'multiDevice',
  'feeStructures',
  'pdfReceipts',
  'homework',
  'tests',
  'studyMaterials',
  'lessonPlans',
  'whatsappReports',
  'advancedPdfReports',
  'studentIdCards',
  'meritCertificates',
] as const;

export type FeatureKey = (typeof FEATURE_KEYS)[number];

export interface PlanQuotas {
  maxStudents: number; // < 0 or >= 999999 denotes Unlimited
  maxBatches: number;
  maxStaff: number;
  dailyBackupRestoreLimit: number;
}

export interface DynamicPlanDef {
  id: string;
  version: number;
  name: string;
  description: string;
  price: number;
  annualPrice: number;
  priceINR: number;
  annualPriceINR: number;
  currency: string;
  currencySymbol: string;
  durationDays: number;
  isActive: boolean;
  archived: boolean;
  isTrialDefault: boolean;
  displayOrder: number;
  badgeText: string;
  quotas: PlanQuotas;
  features: string[];
  screenPermissions: Record<ScreenKey, AccessMode>;
  featurePermissions: Record<FeatureKey, AccessMode>;
  createdAt?: string;
  updatedAt?: string;
}

export const DEFAULT_TRIAL_DAYS = 7;
export const DEFAULT_DAILY_BACKUP_RESTORE_LIMIT = 3;

/**
 * Restricted entitlement profile applied whenever an institute is unsubscribed,
 * expired, revoked, or cancelled. Never grants a permanent free plan.
 */
export const RESTRICTED_ENTITLEMENTS: {
  quotas: PlanQuotas;
  screenPermissions: Record<ScreenKey, AccessMode>;
  featurePermissions: Record<FeatureKey, AccessMode>;
} = {
  quotas: {
    maxStudents: 0,
    maxBatches: 0,
    maxStaff: 0,
    dailyBackupRestoreLimit: 0,
  },
  screenPermissions: {
    dashboard: 'read_only',
    students: 'read_only',
    batches: 'read_only',
    attendance: 'read_only',
    fees: 'read_only',
    academics: 'locked',
    notices: 'locked',
    reports: 'locked',
    staff: 'locked',
    scheduling: 'locked',
    settings: 'full',
  },
  featurePermissions: {
    cloudSync: 'locked',
    multiDevice: 'locked',
    feeStructures: 'locked',
    pdfReceipts: 'locked',
    homework: 'locked',
    tests: 'locked',
    studyMaterials: 'locked',
    lessonPlans: 'locked',
    whatsappReports: 'locked',
    advancedPdfReports: 'locked',
    studentIdCards: 'locked',
    meritCertificates: 'locked',
  },
};

/**
 * Initial database seed catalog used ONLY when Firestore `system_config/plans`
 * has not been initialized yet. Runtime authorization and pricing always read
 * dynamically from the resolved plan object rather than hardcoded tier checks.
 */
/**
 * Validates production environment configuration and fails closed with SECURITY_CONFIG_ERROR
 * if required secrets are missing. This is called on every request for defense-in-depth.
 */
export function validateProductionConfig(env: Env): void {
  const isProduction = env.ENVIRONMENT === 'production';
  
  if (!isProduction) return;

  // 1. RATE_LIMIT_KV binding required when REQUIRE_RATE_LIMIT_KV === 'true'
  const requireRateLimitKv = String(env.REQUIRE_RATE_LIMIT_KV || '').toLowerCase() === 'true';
  if (requireRateLimitKv && !env.RATE_LIMIT_KV) {
    throw new Error(
      'SECURITY_CONFIG_ERROR: RATE_LIMIT_KV binding is required in production when REQUIRE_RATE_LIMIT_KV=true. Configure a KV namespace for rate limiting.'
    );
  }

  // 2. OTP_HMAC_SECRET required for OTP security
  if (!env.OTP_HMAC_SECRET || env.OTP_HMAC_SECRET.trim().length === 0) {
    throw new Error(
      'SECURITY_CONFIG_ERROR: OTP_HMAC_SECRET is required in production. Set a strong HMAC secret for OTP token signing.'
    );
  }

  // 3. LICENSE_SIGNING_PRIVATE_KEY required for license signing
  if (!env.LICENSE_SIGNING_PRIVATE_KEY || env.LICENSE_SIGNING_PRIVATE_KEY.trim().length === 0) {
    throw new Error(
      'SECURITY_CONFIG_ERROR: LICENSE_SIGNING_PRIVATE_KEY is required in production. Set LICENSE_SIGNING_PRIVATE_KEY (Ed25519 PKCS#8) in environment secrets.'
    );
  }
}

export const SUBSCRIPTION_PLANS: DynamicPlanDef[] = [
  {
    id: 'core99',
    version: 1,
    name: 'Core Plan',
    description: 'Essential cloud operations for growing coaching institutes',
    price: 99,
    annualPrice: 948,
    priceINR: 99,
    annualPriceINR: 948,
    currency: 'INR',
    currencySymbol: '₹',
    durationDays: 30,
    isActive: true,
    archived: false,
    isTrialDefault: false,
    displayOrder: 1,
    badgeText: 'STARTER',
    quotas: {
      maxStudents: 150,
      maxBatches: 10,
      maxStaff: 5,
      dailyBackupRestoreLimit: DEFAULT_DAILY_BACKUP_RESTORE_LIMIT,
    },
    features: [
      'Up to 150 Students',
      'Up to 10 Batches',
      'Up to 5 Staff Members',
      'Attendance & Fee Tracking',
      'Cloud Sync & Multi-Device Access',
      'Basic PDF Receipts',
    ],
    screenPermissions: {
      dashboard: 'full',
      students: 'full',
      batches: 'full',
      attendance: 'full',
      fees: 'full',
      academics: 'locked',
      notices: 'full',
      reports: 'read_only',
      staff: 'full',
      scheduling: 'full',
      settings: 'full',
    },
    featurePermissions: {
      cloudSync: 'full',
      multiDevice: 'full',
      feeStructures: 'full',
      pdfReceipts: 'full',
      homework: 'locked',
      tests: 'locked',
      studyMaterials: 'locked',
      lessonPlans: 'locked',
      whatsappReports: 'locked',
      advancedPdfReports: 'locked',
      studentIdCards: 'locked',
      meritCertificates: 'locked',
    },
  },
  {
    id: 'smart199',
    version: 1,
    name: 'Smart Plan',
    description: 'Unlimited scale with full academics, WhatsApp & analytics suite',
    price: 199,
    annualPrice: 1908,
    priceINR: 199,
    annualPriceINR: 1908,
    currency: 'INR',
    currencySymbol: '₹',
    durationDays: 30,
    isActive: true,
    archived: false,
    isTrialDefault: true,
    displayOrder: 2,
    badgeText: 'POPULAR',
    quotas: {
      maxStudents: -1,
      maxBatches: -1,
      maxStaff: -1,
      dailyBackupRestoreLimit: DEFAULT_DAILY_BACKUP_RESTORE_LIMIT,
    },
    features: [
      'Unlimited Students, Batches & Staff',
      'Full Academics Hub (Homework & Tests)',
      'Study Materials & Lesson Plans',
      'Automated WhatsApp Reports & Queue',
      'Graphical Performance PDF Reports',
      'Student ID Cards & Merit Certificates',
    ],
    screenPermissions: {
      dashboard: 'full',
      students: 'full',
      batches: 'full',
      attendance: 'full',
      fees: 'full',
      academics: 'full',
      notices: 'full',
      reports: 'full',
      staff: 'full',
      scheduling: 'full',
      settings: 'full',
    },
    featurePermissions: {
      cloudSync: 'full',
      multiDevice: 'full',
      feeStructures: 'full',
      pdfReceipts: 'full',
      homework: 'full',
      tests: 'full',
      studyMaterials: 'full',
      lessonPlans: 'full',
      whatsappReports: 'full',
      advancedPdfReports: 'full',
      studentIdCards: 'full',
      meritCertificates: 'full',
    },
  },
];
