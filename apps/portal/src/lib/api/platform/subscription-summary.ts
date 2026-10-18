/**
 * Platform API — subscription mix and renewal pipeline.
 */

import { backendApi } from '../backend-api-client';

/**
 * Plan mix and renewal pipeline for /platform-admin/subscriptions.
 *
 * That page used to state "Enterprise 12 / Professional 45 / Basic 128" and
 * "28 renewals this month" as JSX literals under headings that assert
 * measurement, and issued no request at all — so every deployment showed the
 * same four numbers.
 */
export interface PlatformSubscriptionSummary {
  planMix: Array<{ tier: string; count: number }>;
  renewalsThisMonth: number;
  activeTenants: number;
}

export async function fetchPlatformSubscriptionSummary(): Promise<PlatformSubscriptionSummary> {
  const { data } = await backendApi.get<PlatformSubscriptionSummary>(
    '/platform/subscriptions/summary',
  );
  return data;
}
