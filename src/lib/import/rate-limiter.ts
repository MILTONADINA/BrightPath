/**
 * Rate limiting utilities for bulk operations
 * Prevents abuse of invite/notification systems
 */

import { backendApi } from "@/lib/api/backendApi";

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

  // Check bulk size limit (client-side quick check)
  if (requestedCount > config.maxBulkInviteSize) {
    return {
      allowed: false,
      remaining: 0,
      resetAt: now,
      reason: `Bulk invite size exceeds limit of ${config.maxBulkInviteSize}`
    };
  }

  try {
    // TODO: Create backend endpoint POST /import/rate-limit/check
    const { data } = await backendApi.post<{
      allowed: boolean;
      remaining: number;
      resetAt: string;
      reason?: string;
    }>('/import/rate-limit/check', {
      tenantId,
      requestedCount,
      config,
    });

    return {
      allowed: data?.allowed ?? true,
      remaining: data?.remaining ?? config.maxInvitesPerHour,
      resetAt: data?.resetAt ? new Date(data.resetAt) : new Date(now.getTime() + 60 * 60 * 1000),
      reason: data?.reason,
    };
  } catch {
    // On error, allow the request (fail open for rate limiting on client side)
    return {
      allowed: true,
      remaining: config.maxInvitesPerHour,
      resetAt: new Date(now.getTime() + 60 * 60 * 1000),
    };
  }
}

/**
 * Get tenant's plan-based rate limit configuration
 */
export async function getTenantRateLimits(tenantId: string): Promise<RateLimitConfig> {
  try {
    // TODO: Create backend endpoint GET /import/rate-limit/config/:tenantId
    const { data } = await backendApi.get<RateLimitConfig>(`/import/rate-limit/config/${tenantId}`);
    return data || DEFAULT_CONFIG;
  } catch {
    return DEFAULT_CONFIG;
  }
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
