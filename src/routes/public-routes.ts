import { FirestoreClient } from '../firebase/firestore';
import { resolvePlanCatalogDoc } from '../subscription/plans';
import { jsonResponse } from '../utils/response';
import { nowIso } from '../utils/dates';

export async function handleHealth(firestore?: FirestoreClient, origin: string | null = null): Promise<Response> {
  let firestoreHealth: { healthy: boolean; latencyMs?: number; error?: string } = { healthy: true, latencyMs: 0 };
  if (firestore) {
    firestoreHealth = await firestore.checkHealth();
  }

  const isHealthy = firestoreHealth.healthy;
  return jsonResponse(
    {
      success: isHealthy,
      status: isHealthy ? 'healthy' : 'degraded',
      service: 'ryubreed-subscription-api',
      timestamp: nowIso(),
      dependencies: {
        firestore: {
          status: isHealthy ? 'up' : 'down',
          latencyMs: firestoreHealth.latencyMs,
          ...(firestoreHealth.error ? { error: firestoreHealth.error } : {}),
        },
      },
    },
    isHealthy ? 200 : 503,
    origin
  );
}

export async function handlePlans(firestore?: FirestoreClient, origin: string | null = null): Promise<Response> {
  const catalog = await resolvePlanCatalogDoc(firestore);
  const activePlans = catalog.plans.filter((p) => p.isActive && !p.archived);

  return jsonResponse(
    {
      success: true,
      plans: activePlans,
      plansVersion: catalog.plansVersion,
      trialDurationDays: catalog.trialDurationDays,
    },
    200,
    origin
  );
}
