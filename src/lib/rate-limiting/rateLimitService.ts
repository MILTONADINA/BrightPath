/**
 * Rate Limiting Service
 * Provides client-side rate limiting for various operations
 */

import { supabase } from "@/integrations/supabase/client.ts";

export interface RateLimitCheck {
  allowed: boolean;
  remaining?: number;
  limit?: number;
  resetAt?: Date;
  message?: string;
}

/**
 * Check if operation is allowed under rate limits
 */
export async function checkRateLimit(
  operation: 'bulk_import' | 'invite_send' | 'export' | 'message_send',
  count: number = 1
): Promise<RateLimitCheck> {
  try {
    // Get current user's tenant
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      return { allowed: false, message: 'Not authenticated' };
    }

    const { data: profile } = await supabase
      .from('profiles')
      .select('tenant_id')
      .eq('id', user.id)
      .single();

    if (!profile?.tenant_id) {
      return { allowed: false, message: 'No tenant found' };
    }

    // Check quota via RPC
    const { data, error } = await supabase.rpc('check_quota_available', {
      p_tenant_id: profile.tenant_id,
      p_counter_key: operation,
      p_increment: count
    });

    if (error) {
      const { prodConsole } = await import("@/lib/production-logger");
      prodConsole.error('Rate limit check error:', error);
      // Fail open: allow operation if quota check fails
      return { allowed: true };
    }

    if (!data) {
      return { allowed: true }; // No limit configured
    }

    // Type guard for the response
    const quotaData = data as { allowed?: boolean; available?: number; limit?: number; reason?: string };

    return {
      allowed: quotaData.allowed === true,
      remaining: quotaData.available ?? undefined,
      limit: quotaData.limit ?? undefined,
      message: quotaData.reason || undefined
    };
  } catch (error) {
    const { prodConsole } = await import("@/lib/production-logger");
    prodConsole.error('Rate limit check error:', error);
    // Fail open: allow operation if check fails
    return { allowed: true };
  }
}

/**
 * Record operation usage (increments counter)
 */
export async function recordUsage(
  operation: 'bulk_import' | 'invite_send' | 'export' | 'message_send',
  count: number = 1
): Promise<void> {
  try {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    const { data: profile } = await supabase
      .from('profiles')
      .select('tenant_id')
      .eq('id', user.id)
      .single();

    if (!profile?.tenant_id) return;

    // Get current period counter
    const now = new Date();
    const periodStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const periodEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59);

    const { data: counter } = await supabase
      .from('usage_counters')
      .select('id, tenant_id, counter_key, count_value, period_start, period_end, created_at, updated_at')
      .eq('tenant_id', profile.tenant_id)
      .eq('counter_key', operation)
      .gte('period_end', now.toISOString())
      .single();

    if (counter) {
      // Update existing counter
      await supabase
        .from('usage_counters')
        .update({
          current_value: (counter.current_value || 0) + count
        })
        .eq('id', counter.id);
    } else {
      // Create new counter for this period
      await supabase
        .from('usage_counters')
        .insert({
          tenant_id: profile.tenant_id,
          counter_key: operation,
          current_value: count,
          period_start: periodStart.toISOString(),
          period_end: periodEnd.toISOString()
        });
    }
  } catch (error) {
    const { prodConsole } = await import("@/lib/production-logger");
    prodConsole.error('Failed to record usage:', error);
    // Non-critical: don't block operation
  }
}

/**
 * Get current usage stats for display
 */
export async function getUsageStats(
  operation: 'bulk_import' | 'invite_send' | 'export' | 'message_send'
): Promise<{
  current: number;
  limit: number | null;
  percentUsed: number;
  unlimited: boolean;
}> {
  try {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      return { current: 0, limit: null, percentUsed: 0, unlimited: false };
    }

    const { data: profile } = await supabase
      .from('profiles')
      .select('tenant_id')
      .eq('id', user.id)
      .single();

    if (!profile?.tenant_id) {
      return { current: 0, limit: null, percentUsed: 0, unlimited: false };
    }

    const { data } = await supabase.rpc('check_quota_available', {
      p_tenant_id: profile.tenant_id,
      p_counter_key: operation,
      p_increment: 0
    });

    if (!data) {
      return { current: 0, limit: null, percentUsed: 0, unlimited: true };
    }

    // Type guard for the response
    const quotaData = data as { current?: number; limit?: number | null; percent_used?: number; unlimited?: boolean };

    return {
      current: quotaData.current || 0,
      limit: quotaData.limit || null,
      percentUsed: quotaData.percent_used || 0,
      unlimited: quotaData.unlimited || false
    };
  } catch (error) {
    const { prodConsole } = await import("@/lib/production-logger");
    prodConsole.error('Failed to get usage stats:', error);
    return { current: 0, limit: null, percentUsed: 0, unlimited: false };
  }
}
