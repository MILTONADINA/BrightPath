/**
 * Rate Limiting Utilities for Edge Functions
 * Prevents abuse on OTP, messaging, and authentication endpoints
 */

import { createClient } from "jsr:@supabase/supabase-js@2";

interface RateLimitConfig {
  windowMs: number;  // Time window in milliseconds
  maxRequests: number;  // Max requests per window
}

const RATE_LIMIT_CONFIGS: Record<string, RateLimitConfig> = {
  otp: { windowMs: 60000, maxRequests: 3 },  // 3 per minute
  sms: { windowMs: 60000, maxRequests: 5 },  // 5 per minute
  whatsapp: { windowMs: 60000, maxRequests: 5 },  // 5 per minute
  email: { windowMs: 60000, maxRequests: 10 },  // 10 per minute
  login: { windowMs: 300000, maxRequests: 5 },  // 5 per 5 minutes
};

/**
 * Check rate limit for a given operation
 */
export async function checkRateLimit(
  supabaseClient: ReturnType<typeof createClient>,
  operationKey: string,
  identifier: string,  // IP address, user_id, or phone/email
  tenantId?: string
): Promise<{ allowed: boolean; retryAfter?: number }> {
  const config = RATE_LIMIT_CONFIGS[operationKey];
  if (!config) {
    console.warn(`No rate limit config for operation: ${operationKey}`);
    return { allowed: true };
  }

  const windowStart = new Date(Date.now() - config.windowMs);
  
  try {
    // Count recent requests
    const { count, error } = await supabaseClient
      .from("rate_limit_log")
      .select("*", { count: "exact", head: true })
      .eq("operation_key", operationKey)
      .eq("ip_address", identifier)
      .gte("created_at", windowStart.toISOString());

    if (error) {
      console.error("Rate limit check error:", error);
      return { allowed: true }; // Fail open to avoid blocking legitimate traffic
    }

    const requestCount = count || 0;

    if (requestCount >= config.maxRequests) {
      const retryAfter = Math.ceil(config.windowMs / 1000);
      return { allowed: false, retryAfter };
    }

    // Log this request
    await supabaseClient.from("rate_limit_log").insert({
      tenant_id: tenantId,
      operation_key: operationKey,
      ip_address: identifier,
    });

    return { allowed: true };
  } catch (err) {
    console.error("Rate limit error:", err);
    return { allowed: true }; // Fail open
  }
}

/**
 * Extract IP address from request
 */
export function getClientIP(req: Request): string {
  return (
    req.headers.get("x-forwarded-for")?.split(",")[0].trim() ||
    req.headers.get("x-real-ip") ||
    "unknown"
  );
}

/**
 * Create rate limit error response
 */
export function rateLimitResponse(retryAfter: number): Response {
  return new Response(
    JSON.stringify({
      error: "Too many requests",
      message: `Rate limit exceeded. Please try again in ${retryAfter} seconds.`,
      retryAfter,
    }),
    {
      status: 429,
      headers: {
        "Content-Type": "application/json",
        "Retry-After": retryAfter.toString(),
      },
    }
  );
}
