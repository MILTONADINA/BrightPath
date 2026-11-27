/**
 * Quota Service
 * Manages usage counters and quota enforcement
 * Migrated to use backend API instead of direct Supabase calls
 */

import { backendApi } from "@/lib/api/backendApi";

export interface QuotaStatus {
  allowed: boolean;
  unlimited: boolean;
  limit?: number;
  current?: number;
  available?: number;
  percentUsed?: number;
  reason?: string;
  period_end?: string;
}

/**
 * Check if quota is available for an action
 */
export async function checkQuotaAvailable(
  _tenantId: string,
  counterKey: string,
  increment: number = 1
): Promise<QuotaStatus> {
  try {
    const { data } = await backendApi.get<QuotaStatus>('/entitlements/quota/check', {
      params: { counterKey, increment: String(increment) }
    });
    return data;
  } catch (error) {
    const { prodConsole } = await import("@/lib/production-logger");
    prodConsole.error('Error checking quota:', error);
    throw error;
  }
}

/**
 * Increment a usage counter
 */
export async function incrementUsage(
  _tenantId: string,
  counterKey: string,
  incrementBy: number = 1
): Promise<void> {
  try {
    await backendApi.post('/entitlements/quota/increment', {
      counterKey,
      incrementBy
    });
  } catch (error) {
    const { prodConsole } = await import("@/lib/production-logger");
    prodConsole.error('Error incrementing usage:', error);
    throw error;
  }
}

/**
 * Get current usage for a counter
 */
export async function getCurrentUsage(
  _tenantId: string,
  counterKey: string
): Promise<number> {
  try {
    const { data } = await backendApi.get<{ usage: number }>('/entitlements/quota/usage', {
      params: { counterKey }
    });
    return data.usage || 0;
  } catch (error) {
    const { prodConsole } = await import("@/lib/production-logger");
    prodConsole.error('Error fetching usage:', error);
    throw error;
  }
}

/**
 * Check quota and increment if allowed
 * Returns whether the action was allowed
 */
export async function checkAndIncrementQuota(
  tenantId: string,
  counterKey: string,
  increment: number = 1
): Promise<{ allowed: boolean; reason?: string; status: QuotaStatus }> {
  const status = await checkQuotaAvailable(tenantId, counterKey, increment);

  if (status.allowed) {
    await incrementUsage(tenantId, counterKey, increment);
  }

  return {
    allowed: status.allowed,
    reason: status.reason,
    status
  };
}
