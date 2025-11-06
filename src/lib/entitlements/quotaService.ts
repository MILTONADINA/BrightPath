/**
 * Quota Service
 * Manages usage counters and quota enforcement
 */

import { supabase } from "@/integrations/supabase/client.ts";

export interface QuotaStatus {
  allowed: boolean;
  unlimited: boolean;
  limit?: number;
  current?: number;
  available?: number;
  percentUsed?: number;
  reason?: string;
}

/**
 * Check if quota is available for an action
 */
export async function checkQuotaAvailable(
  tenantId: string,
  counterKey: string,
  increment: number = 1
): Promise<QuotaStatus> {
  const { data, error } = await supabase.rpc("check_quota_available", {
    p_tenant_id: tenantId,
    p_counter_key: counterKey,
    p_increment: increment
  });

  if (error) {
    const { prodConsole } = await import("@/lib/production-logger");
    prodConsole.error('Error checking quota:', error);
    throw error;
  }

  return data as QuotaStatus;
}

/**
 * Increment a usage counter
 */
export async function incrementUsage(
  tenantId: string,
  counterKey: string,
  incrementBy: number = 1
): Promise<void> {
  // Get current period boundaries (monthly)
  const now = new Date();
  const periodStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const periodEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59);

  // Check if counter exists for this period
  const { data: existing } = await supabase
    .from("usage_counters")
    .select('id, tenant_id, counter_key, count_value, period_start, period_end, created_at, updated_at')
    .eq('tenant_id', tenantId)
    .eq('counter_key', counterKey)
    .gte('period_start', periodStart.toISOString())
    .lte('period_end', periodEnd.toISOString())
    .maybeSingle();

  if (existing) {
    // Update existing counter
    const existingData = existing as { id: string; current_value: number };
    const { error } = await supabase
      .from("usage_counters")
      .update({
        current_value: existingData.current_value + incrementBy
      })
      .eq('id', existingData.id);

    if (error) throw error;
  } else {
    // Create new counter for this period
    const { error } = await supabase
      .from("usage_counters")
      .insert({
        tenant_id: tenantId,
        counter_key: counterKey,
        period_start: periodStart.toISOString(),
        period_end: periodEnd.toISOString(),
        current_value: incrementBy
      });

    if (error) throw error;
  }
}

/**
 * Get current usage for a counter
 */
export async function getCurrentUsage(
  tenantId: string,
  counterKey: string
): Promise<number> {
  const now = new Date();
  const periodStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const periodEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59);

  const { data, error } = await supabase
    .from("usage_counters")
    .select('current_value')
    .eq('tenant_id', tenantId)
    .eq('counter_key', counterKey)
    .gte('period_start', periodStart.toISOString())
    .lte('period_end', periodEnd.toISOString())
    .maybeSingle();

  if (error) {
    const { prodConsole } = await import("@/lib/production-logger");
    prodConsole.error('Error fetching usage:', error);
    return 0;
  }

  const usageData = data as { current_value?: number } | null;
  return usageData?.current_value || 0;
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
