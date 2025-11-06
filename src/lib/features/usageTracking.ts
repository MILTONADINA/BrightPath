/**
 * Usage Tracking and Quota Management
 * Non-PII tracking of feature usage against limits
 */

import { supabase } from "@/integrations/supabase/client.ts";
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

  // Get current usage
  const { data: usage, error } = await supabase
    .from("usage_counters")
    .select("current_value")
    .eq("tenant_id", tenantId)
    .eq("counter_key", featureKey)
    .gte("period_start", start.toISOString())
    .lte("period_end", end.toISOString())
    .maybeSingle();

  if (error) {
    const { prodConsole } = await import("@/lib/production-logger");
    prodConsole.error("Error checking quota:", error);
    return {
      allowed: false,
      unlimited: false,
      reason: "Error checking usage quota",
    };
  }

  const currentUsage = usage?.current_value || 0;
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

  const { start, end } = getPeriodBoundaries(limitDef.period);

  try {
    // Check for idempotency (avoid double counting)
    if (requestId) {
      const { data: existing, error: checkError } = await supabase
        .from("usage_events")
        .select("id")
        .eq("tenant_id", tenantId)
        .eq("feature_key", featureKey)
        .eq("request_id", requestId)
        .maybeSingle();

      if (!checkError && existing) {
        // Already counted
        return { success: true };
      }
    }

    // Use RPC function to increment atomically
    const { data, error: rpcError } = await (supabase as Record<string, unknown>).rpc(
      "increment_usage_counter",
      {
        p_tenant_id: tenantId,
        p_counter_key: featureKey,
        p_increment: increment,
      }
    );

    if (rpcError || !data?.success) {
      const { prodConsole } = await import("@/lib/production-logger");
      prodConsole.error("Error incrementing usage:", rpcError || data?.error);
      return { success: false, error: rpcError?.message || data?.error || "Unknown error" };
    }

    // Log event for idempotency
    if (requestId) {
      await supabase.from("usage_events").insert({
        tenant_id: tenantId,
        feature_key: featureKey,
        request_id: requestId,
        increment,
      } as Record<string, unknown>);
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
  const { data: counters, error } = await supabase
    .from("usage_counters")
    .select("counter_key, current_value")
    .eq("tenant_id", tenantId)
    .gte("period_end", new Date().toISOString());

  if (error || !counters) {
    const { prodConsole } = await import("@/lib/production-logger");
    prodConsole.error("Error fetching usage summary:", error);
    return [];
  }

  return (counters as Array<{ counter_key: string; current_value: number }>).map((counter) => {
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
}

/**
 * Check if approaching limit (>80%)
 */
export function isApproachingLimit(current: number, limit: number | null): boolean {
  if (!limit) return false;
  return current / limit >= 0.8;
}
