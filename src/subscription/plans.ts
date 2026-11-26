import { SUBSCRIPTION_PLANS } from '../config';
import { FirestoreClient } from '../firebase/firestore';

export interface SubscriptionPlanDef {
  id: string;
  name: string;
  priceINR: number;
  annualPriceINR: number;
  durationDays: number;
  features: string[];
}

/**
 * Resolves subscription plans authoritatively from Firestore `system_config/plans`,
 * falling back to compile-time defaults when unconfigured or offline.
 */
export async function resolveDynamicPlans(
  firestore?: FirestoreClient
): Promise<SubscriptionPlanDef[]> {
  if (firestore) {
    try {
      const doc = await firestore.getDocument<{ plans?: unknown[] }>('system_config/plans');
      if (doc && Array.isArray(doc.plans) && doc.plans.length > 0) {
        return doc.plans as SubscriptionPlanDef[];
      }
    } catch {
      // Fallback to static plans on read failure
    }
  }
  return SUBSCRIPTION_PLANS;
}

export function matchPlanById(
  plans: SubscriptionPlanDef[],
  rawPlanId?: string
): SubscriptionPlanDef {
  const normalized = (rawPlanId || '').trim().toLowerCase();
  const canonicalId = normalized === 'smart299' || normalized === 'smart'
    ? 'smart199'
    : (normalized === 'core' ? 'core99' : normalized);

  return (
    plans.find((p) => p.id.toLowerCase() === canonicalId) ||
    SUBSCRIPTION_PLANS.find((p) => p.id.toLowerCase() === canonicalId) ||
    plans[0] ||
    SUBSCRIPTION_PLANS[0]
  );
}
