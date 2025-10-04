/**
 * Strict CORS Handler for Payment and Sensitive Endpoints
 * Single allowed origin, no wildcards in production
 */

import { edgeConfig } from "./config.ts";

const ALLOWED_ORIGIN = edgeConfig.allowedOrigin;
const isProduction = edgeConfig.env === "production";

/**
 * Validate origin against allowed list
 */
function isAllowedOrigin(origin: string | null): boolean {
  if (!origin) return false;
  
  // In development, allow localhost and preview URLs
  if (!isProduction) {
    return (
      origin === ALLOWED_ORIGIN ||
      origin.startsWith('http://localhost') ||
      origin.includes('.lovable.app')
    );
  }

  // In production, strict single origin only
  return origin === ALLOWED_ORIGIN;
}

/**
 * Create CORS headers for response
 */
export function getCorsHeaders(requestOrigin: string | null): HeadersInit {
  const origin = isAllowedOrigin(requestOrigin) ? requestOrigin : '';

  return {
    'Access-Control-Allow-Origin': origin || '',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, idempotency-key',
    'Access-Control-Max-Age': '86400', // 24 hours
  };
}

/**
 * Handle OPTIONS preflight request
 */
export function handleCorsPreflightPayment(req: Request): Response {
  const origin = req.headers.get('origin');
  const corsHeaders = getCorsHeaders(origin);

  return new Response(null, {
    status: 204,
    headers: corsHeaders,
  });
}

/**
 * Validate request origin for sensitive operations
 * Returns error response if origin is not allowed
 */
export function validateOrigin(req: Request): Response | null {
  const origin = req.headers.get('origin');

  if (isProduction && !isAllowedOrigin(origin)) {
    return new Response(
      JSON.stringify({
        error: 'Forbidden',
        code: 'INVALID_ORIGIN',
      }),
      {
        status: 403,
        headers: { 'Content-Type': 'application/json' },
      }
    );
  }

  return null;
}
