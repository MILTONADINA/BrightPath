/**
 * Strict CORS Guard for Edge Functions
 * Validates origin against ALLOWED_ORIGINS secret
 * 
 * Usage:
 *   import { withCors } from "../_shared/cors-guard.ts";
 *   Deno.serve(withCors(async (req) => { ... }));
 * 
 * Set ALLOWED_ORIGINS as comma-separated list in function secrets
 * Supports wildcard patterns: https://*.lovable.app
 * Empty/unset = allow all (dev only)
 * SANDBOX_MODE=true auto-includes Lovable/localhost origins
 */

// Sandbox origins (dev/preview)
const SANDBOX_ORIGINS = [
  'http://localhost:8080',
  'http://localhost:5173',
  'https://*.lovable.app',
  'https://*.lovable.dev',
];

function matchesPattern(origin: string, pattern: string): boolean {
  if (pattern.includes('*')) {
    const regex = new RegExp('^' + pattern.replace(/\*/g, '.*').replace(/\./g, '\\.') + '$');
    return regex.test(origin);
  }
  return origin === pattern;
}

export function withCors(
  handler: (req: Request) => Promise<Response> | Response
): (req: Request) => Promise<Response> {
  return async (req: Request): Promise<Response> => {
    const allowedOriginsRaw = Deno.env.get("ALLOWED_ORIGINS") ?? "";
    const sandboxMode = Deno.env.get("SANDBOX_MODE") === "true";
    
    let allowedOrigins = allowedOriginsRaw
      .split(",")
      .map(s => s.trim())
      .filter(Boolean);

    // In sandbox mode, merge sandbox origins
    if (sandboxMode) {
      allowedOrigins = [...allowedOrigins, ...SANDBOX_ORIGINS];
    }

    const origin = req.headers.get("Origin") ?? "";
    const isAllowed = allowedOrigins.length === 0 || 
      allowedOrigins.some(pattern => matchesPattern(origin, pattern));

    // Handle preflight
    if (req.method === "OPTIONS") {
      return new Response(null, {
        status: 204,
        headers: {
          "Access-Control-Allow-Origin": isAllowed ? origin : "",
          "Vary": "Origin",
          "Access-Control-Allow-Methods": "GET, POST, PUT, PATCH, DELETE, OPTIONS",
          "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, idempotency-key",
          "Access-Control-Max-Age": "86400",
        },
      });
    }

    // Reject forbidden origins
    if (!isAllowed) {
      console.error(`[CORS] Rejected origin: ${origin}`);
      return new Response(
        JSON.stringify({ error: "Forbidden", code: "INVALID_ORIGIN" }),
        {
          status: 403,
          headers: { "Content-Type": "application/json" },
        }
      );
    }

    // Execute handler
    const response = await handler(req);

    // Add CORS headers to response
    const headers = new Headers(response.headers);
    headers.set("Access-Control-Allow-Origin", origin);
    headers.set("Vary", "Origin");

    return new Response(response.body, {
      status: response.status,
      statusText: response.statusText,
      headers,
    });
  };
}
