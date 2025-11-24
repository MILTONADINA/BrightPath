/**
 * Rate limiting utilities for bulk operations
 * Prevents abuse of invite/notification systems
 */

import { supabase } from "@/integrations/supabase/client";

export interface RateLimitConfig {
  maxInvitesPerHour: number;
  maxInvitesPerDay: number;
  maxBulkInviteSize: number;
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  resetAt: Date;
  reason?: string;
}

const DEFAULT_CONFIG: RateLimitConfig = {
  maxInvitesPerHour: 100,
  maxInvitesPerDay: 1000,
  maxBulkInviteSize: 500
};

/**
 * Check if user can send invites based on rate limits
 */
export async function checkInviteRateLimit(
  tenantId: string,
  requestedCount: number,
  config: RateLimitConfig = DEFAULT_CONFIG
): Promise<RateLimitResult> {
  const now = new Date();
  const oneHourAgo = new Date(now.getTime() - 60 * 60 * 1000);
  const oneDayAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);

  // Check bulk size limit
  if (requestedCount > config.maxBulkInviteSize) {
    return {
      allowed: false,
      remaining: 0,
      resetAt: now,
      reason: `Bulk invite size exceeds limit of ${config.maxBulkInviteSize}`
    };
  }

  // Check hourly limit
  const { count: hourlyCount } = await supabase
    .from('user_invitations_v2')
    .select('*', { count: 'exact', head: true })
    .eq('tenant_id', tenantId)
    .gte('created_at', oneHourAgo.toISOString());

  const hourlyRemaining = config.maxInvitesPerHour - (hourlyCount || 0);

  if (hourlyRemaining < requestedCount) {
    return {
      allowed: false,
      remaining: hourlyRemaining,
      resetAt: new Date(oneHourAgo.getTime() + 60 * 60 * 1000),
      reason: `Hourly rate limit reached. ${hourlyRemaining} invites remaining this hour.`
    };
  }

  // Check daily limit
  const { count: dailyCount } = await supabase
    .from('user_invitations_v2')
    .select('*', { count: 'exact', head: true })
    .eq('tenant_id', tenantId)
    .gte('created_at', oneDayAgo.toISOString());

  const dailyRemaining = config.maxInvitesPerDay - (dailyCount || 0);

  if (dailyRemaining < requestedCount) {
    return {
      allowed: false,
      remaining: dailyRemaining,
      resetAt: new Date(oneDayAgo.getTime() + 24 * 60 * 60 * 1000),
      reason: `Daily rate limit reached. ${dailyRemaining} invites remaining today.`
    };
  }

  return {
    allowed: true,
    remaining: Math.min(hourlyRemaining, dailyRemaining),
    resetAt: new Date(oneHourAgo.getTime() + 60 * 60 * 1000)
  };
}

/**
 * Get tenant's plan-based rate limit configuration
 */
export async function getTenantRateLimits(tenantId: string): Promise<RateLimitConfig> {
  const { data: entitlements } = await supabase
    .rpc('get_tenant_entitlements_v2', { p_tenant_id: tenantId });

  if (!entitlements) return DEFAULT_CONFIG;

  const invitesPerHour = entitlements.find((e: { feature_key?: string; limit_value?: number }) => e.feature_key === 'invites_per_hour')?.limit_value || DEFAULT_CONFIG.maxInvitesPerHour;
  const invitesPerDay = entitlements.find((e: { feature_key?: string; limit_value?: number }) => e.feature_key === 'invites_per_day')?.limit_value || DEFAULT_CONFIG.maxInvitesPerDay;
  const bulkSize = entitlements.find((e: { feature_key?: string; limit_value?: number }) => e.feature_key === 'bulk_import_size')?.limit_value || DEFAULT_CONFIG.maxBulkInviteSize;

  return {
    maxInvitesPerHour: invitesPerHour,
    maxInvitesPerDay: invitesPerDay,
    maxBulkInviteSize: bulkSize
  };
}

/**
 * Record invite attempt for rate limiting
 */
export async function recordInviteAttempt(
  tenantId: string,
  count: number
): Promise<void> {
  // This is tracked automatically by user_invitations_v2 table
  // This function is a placeholder for future enhancements
  // Log rate limit usage (dev only - production uses structured logging via prodConsole)
  if (import.meta.env.DEV) {
    import("@/lib/production-logger").then(({ prodConsole }) => {
      prodConsole.warn(`Recorded ${count} invite attempts for tenant ${tenantId}`);
    }).catch(() => {
      // Silent fallback - rate limiting is operational without logging
    });
  }
}
