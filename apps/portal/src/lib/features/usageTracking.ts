/**
 * Usage Tracking and Quota Management - Backend-First Architecture
 * Non-PII tracking of feature usage against limits
 */

import { backendApi } from "@/lib/api/backendApi";
import { getPlanLimit, type PlanCode, type LimitPeriod } from "./planMatrix";

export interface UsageRecord {
  tenant_id: string;
  feature_key: string;
  period_start: string;
  period_end: string;
  current_value: number;
  limit_value: number | null;
  period_type: LimitPeriod;
}

export interface QuotaCheckResult {
  allowed: boolean;
  unlimited: boolean;
  limit?: number;
  current?: number;
  available?: number;
  percent_used?: number;
  reason?: string;
}

/**
 * Get current period boundaries based on period type
 */
function getPeriodBoundaries(periodType: LimitPeriod): { start: Date; end: Date } {
  const now = new Date();
  const start = new Date(now);
  const end = new Date(now);

  switch (periodType) {
    case "day":
      start.setHours(0, 0, 0, 0);
      end.setHours(23, 59, 59, 999);
      break;
    case "month":
      start.setDate(1);
      start.setHours(0, 0, 0, 0);
      end.setMonth(end.getMonth() + 1, 0);
      end.setHours(23, 59, 59, 999);
      break;
    case "term": {
      // Approximate: 4 months per term
      const currentMonth = now.getMonth();
      const termStart = Math.floor(currentMonth / 4) * 4;
      start.setMonth(termStart, 1);
      start.setHours(0, 0, 0, 0);
      end.setMonth(termStart + 4, 0);
      end.setHours(23, 59, 59, 999);
      break;
    }
    case "year": {
      start.setMonth(0, 1);
      start.setHours(0, 0, 0, 0);
      end.setMonth(11, 31);
      end.setHours(23, 59, 59, 999);
      break;
    }
    default:
      break;
  }

  return { start, end };
}

/**
 * Check if usage is within quota
 */
export async function checkQuota(
  tenantId: string,
  featureKey: string,
  planCode: PlanCode,
  increment: number = 1
): Promise<QuotaCheckResult> {
  const limitDef = getPlanLimit(planCode, featureKey);

  // No limit defined = unlimited
  if (!limitDef) {
    return {
      allowed: true,
      unlimited: true,
    };
  }

  const { start, end } = getPeriodBoundaries(limitDef.period);

  try {
    const { data } = await backendApi.get<{ current_value: number } | null>('/billing/usage/current', {
      params: {
        tenantId,
        featureKey,
        periodStart: start.toISOString(),
        periodEnd: end.toISOString()
      }
    });

    const currentUsage = data?.current_value || 0;
    const available = limitDef.value - currentUsage;

    if (currentUsage + increment <= limitDef.value) {
      return {
        allowed: true,
        unlimited: false,
        limit: limitDef.value,
        current: currentUsage,
        available,
        percent_used: Math.round((currentUsage / limitDef.value) * 100),
      };
    }

    return {
      allowed: false,
      unlimited: false,
      limit: limitDef.value,
      current: currentUsage,
      available: Math.max(0, available),
      percent_used: 100,
      reason: `Quota exceeded for ${featureKey}. Limit: ${limitDef.value} ${limitDef.unit || "uses"}/${limitDef.period}`,
    };
  } catch (error) {
    const { prodConsole } = await import("@/lib/production-logger");
    prodConsole.error("Error checking quota:", error);
    return {
      allowed: false,
      unlimited: false,
      reason: "Error checking usage quota",
    };
  }
}

/**
 * Increment usage counter (idempotent with request_id)
 */
export async function incrementUsage(
  tenantId: string,
  featureKey: string,
  planCode: PlanCode,
  increment: number = 1,
  requestId?: string
): Promise<{ success: boolean; error?: string }> {
  const limitDef = getPlanLimit(planCode, featureKey);

  // No limit = no tracking needed
  if (!limitDef) {
    return { success: true };
  }

  try {
    const { data } = await backendApi.post<{ success: boolean; error?: string }>('/billing/usage/increment', {
      tenantId,
      featureKey,
      increment,
      requestId
    });

    if (!data?.success) {
      return { success: false, error: data?.error || "Unknown error" };
    }

    return { success: true };
  } catch (error) {
    const { prodConsole } = await import("@/lib/production-logger");
    prodConsole.error("Error in incrementUsage:", error);
    return {
      success: false,
      error: error instanceof Error ? error.message : "Unknown error",
    };
  }
}

/**
 * Get usage summary for a tenant
 */
export async function getUsageSummary(
  tenantId: string,
  planCode: PlanCode
): Promise<Array<{ featureKey: string; current: number; limit: number | null; percentUsed: number }>> {
  try {
    const { data } = await backendApi.get<Array<{ counter_key: string; current_value: number }>>(
      '/billing/usage/summary',
      { params: { tenantId } }
    );

    if (!data) return [];

    return data.map((counter) => {
      const limitDef = getPlanLimit(planCode, counter.counter_key);
      const limit = limitDef?.value || null;
      const percentUsed = limit ? Math.round((counter.current_value / limit) * 100) : 0;

      return {
        featureKey: counter.counter_key,
        current: counter.current_value,
        limit,
        percentUsed,
      };
    });
  } catch (error) {
    const { prodConsole } = await import("@/lib/production-logger");
    prodConsole.error("Error fetching usage summary:", error);
    return [];
  }
}

/**
 * Check if approaching limit (>80%)
 */
export function isApproachingLimit(current: number, limit: number | null): boolean {
  if (!limit) return false;
  return current / limit >= 0.8;
}
