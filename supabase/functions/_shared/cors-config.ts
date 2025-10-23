/**
 * Centralized CORS configuration for edge functions
 * Uses environment variable ALLOWED_ORIGIN for production allowlist
 */

export function getCorsHeaders(): Record<string, string> {
  const allowedOrigin = Deno.env.get("ALLOWED_ORIGIN");
  
  // In production, use strict allowlist. In dev, allow all for testing.
  const origin = allowedOrigin || "*";
  
  return {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-webhook-signature, x-webhook-timestamp, stripe-signature",
    "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
    "Access-Control-Max-Age": "86400", // 24 hours
  };
}

/**
 * Handle CORS preflight requests
 */
export function handleCorsPreflightResponse(): Response {
  return new Response(null, {
    status: 204,
    headers: getCorsHeaders(),
  });
}
