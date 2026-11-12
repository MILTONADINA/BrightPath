/**
 * Rate Limiting Service - Backend-First Architecture
 * Provides client-side rate limiting for various operations
 */

import { getAuthenticatedUserId } from "@/lib/api/authenticated-user";
import { backendApi } from "@/lib/api/backendApi";

export interface RateLimitCheck {
  allowed: boolean;
  remaining?: number;
  limit?: number;
  resetAt?: Date;
  message?: string;
  /** True when the quota could not be verified; unavailable checks deny. */
  degraded?: boolean;
}

/** FR-011: the signed-in user from the BFF principal; null when signed out. */
async function getAuthenticatedUser(): Promise<{ id: string } | null> {
  const id = await getAuthenticatedUserId();
  return id ? { id } : null;
}

/**
 * Check if operation is allowed under rate limits
 */
export async function checkRateLimit(
  operation: 'bulk_import' | 'invite_send' | 'export' | 'message_send',
  count: number = 1
): Promise<RateLimitCheck> {
  try {
    const user = await getAuthenticatedUser();
    if (!user) {
      return { allowed: false, message: 'Not authenticated' };
    }

    const { data } = await backendApi.post<{
      allowed: boolean;
      available?: number;
      limit?: number;
      reason?: string;
      degraded?: boolean;
    }>('/billing/rate-limit/check', {
      operation,
      count
    });

    if (!data) {
      return {
        allowed: false,
        degraded: true,
        message: 'Unable to verify your usage quota. Please try again.',
      };
    }

    return {
      allowed: data.allowed === true,
      remaining: data.available,
      limit: data.limit,
      message: data.reason,
      degraded: data.degraded === true
    };
  } catch (error) {
    const { prodConsole } = await import("@/lib/production-logger");
    prodConsole.error('Rate limit check error:', error);
    // A billable effect must never proceed on an unverified reservation check.
    return {
      allowed: false,
      degraded: true,
      message: 'Unable to verify your usage quota. Please try again.',
    };
  }
}

/**
 * Record operation usage (increments counter)
 */
export async function recordUsage(
  operation: 'bulk_import' | 'invite_send' | 'export' | 'message_send',
  count: number = 1,
  idempotencyKey?: string,
): Promise<void> {
  try {
    const user = await getAuthenticatedUser();
    if (!user) throw new Error('Not authenticated');

    const response = await backendApi.post<{ success?: boolean }>(
      '/billing/usage/record',
      {
      operation,
        count,
      },
      ...(idempotencyKey
        ? [{ headers: { 'idempotency-key': idempotencyKey } }]
        : []),
    );
    if (response?.data?.success !== true) {
      throw new Error('Usage reservation was not recorded');
    }
  } catch (error) {
    const { prodConsole } = await import("@/lib/production-logger");
    prodConsole.error('Failed to record usage:', error);
    // The caller must not acknowledge an effect whose tracking reservation
    // failed. Re-throw so the workflow remains visibly indeterminate.
    throw error;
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
    const user = await getAuthenticatedUser();
    if (!user) {
      return { current: 0, limit: null, percentUsed: 0, unlimited: false };
    }

    const { data } = await backendApi.get<{
      current: number;
      limit: number | null;
      percent_used: number;
      unlimited: boolean;
    }>('/billing/usage/stats', {
      params: { operation }
    });

    if (!data) {
      return { current: 0, limit: null, percentUsed: 0, unlimited: true };
    }

    return {
      current: data.current || 0,
      limit: data.limit || null,
      percentUsed: data.percent_used || 0,
      unlimited: data.unlimited || false
    };
  } catch (error) {
    const { prodConsole } = await import("@/lib/production-logger");
    prodConsole.error('Failed to get usage stats:', error);
    return { current: 0, limit: null, percentUsed: 0, unlimited: false };
  }
}
