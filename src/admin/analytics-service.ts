import { FirestoreClient } from '../firebase/firestore';
import { resolveDynamicPlans } from '../subscription/plans';

export class AnalyticsService {
  private firestore: FirestoreClient;

  constructor(firestore: FirestoreClient) {
    this.firestore = firestore;
  }

  async getOverview() {
    const [institutes, subscriptions, payments, plans] = await Promise.all([
      this.firestore.runQuery('institutes', [], 1000),
      this.firestore.runQuery('subscriptions', [], 1000),
      this.firestore.runQuery('subscription_payments', [], 1000),
      resolveDynamicPlans(this.firestore, { includeArchived: true, includeInactive: true }),
    ]);

    let activeSubscriptions = 0;
    let activeTrials = 0;
    let expiredSubscriptions = 0;
    let revokedSubscriptions = 0;
    let unsubscribedInstitutes = 0;
    let expiringSoon = 0;
    const planDistribution: Record<string, { planId: string; planName: string; count: number }> = {};

    for (const p of plans) {
      planDistribution[p.id] = { planId: p.id, planName: p.name, count: 0 };
    }

    const now = Date.now();
    const sevenDaysMs = 7 * 24 * 60 * 60 * 1000;

    for (const inst of institutes) {
      const status = String(inst.subscriptionStatus || '').toLowerCase();
      if (status === 'active') {
        activeSubscriptions++;
        const tier = String(inst.planTier || '');
        if (tier) {
          if (!planDistribution[tier]) {
            planDistribution[tier] = { planId: tier, planName: tier, count: 0 };
          }
          planDistribution[tier].count++;
        }
      } else if (status === 'trial') {
        activeTrials++;
      } else if (status === 'expired') {
        expiredSubscriptions++;
      } else if (status === 'revoked') {
        revokedSubscriptions++;
      } else {
        unsubscribedInstitutes++;
      }

      const endStr = (inst.trialEndsAt as string) || null;
      if (endStr && status === 'trial') {
        const endMs = new Date(endStr).getTime();
        if (endMs > now && endMs - now <= sevenDaysMs) {
          expiringSoon++;
        }
      }
    }

    let totalRevenueINR = 0;
    const revenueByCurrency: Record<string, number> = {};
    for (const p of payments) {
      const amount = Number(p.amount || 0);
      if (!isNaN(amount) && amount > 0) {
        const curr = String(p.currency || 'INR').toUpperCase();
        revenueByCurrency[curr] = (revenueByCurrency[curr] || 0) + amount;
        if (curr === 'INR') {
          totalRevenueINR += amount;
        }
      }
    }

    return {
      totalInstitutes: institutes.length,
      activeSubscriptions,
      activeTrials,
      expiredSubscriptions,
      revokedSubscriptions,
      unsubscribedInstitutes,
      totalSubscriptionsCount: subscriptions.length,
      trialsExpiringSoon: expiringSoon,
      totalRevenueINR,
      revenueByCurrency,
      verifiedPaymentsCount: payments.length,
      activePlansCount: plans.filter((p) => p.isActive && !p.archived).length,
      totalPlansCount: plans.length,
      planDistribution: Object.values(planDistribution),
      timestamp: new Date().toISOString(),
    };
  }
}
