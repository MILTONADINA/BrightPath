/**
 * HMAC-based authentication for edge functions with verify_jwt=false
 *
 * Use this for:
 * - Scheduled/cron jobs
 * - Webhook endpoints from external services
 * - Admin-only operations
 *
 * CRITICAL: Each function should have its own secret to limit blast radius
 */

import { createHmac } from "https://deno.land/std@0.168.0/node/crypto.ts";

export interface HmacAuthResult {
  authenticated: boolean;
  error?: string;
  statusCode?: number;
}

/**
 * Verify HMAC signature for incoming requests
 *
 * Expected headers:
 * - X-Webhook-Signature: HMAC SHA-256 signature of request body
 * - X-Webhook-Timestamp: Unix timestamp (prevents replay attacks)
 *
 * @param request - Incoming HTTP request
 * @param body - Request body (already read)
 * @param secretEnvVar - Name of environment variable containing HMAC secret
 * @param maxAgeSeconds - Maximum age of timestamp (default: 5 minutes)
 * @returns Authentication result
 */
export async function verifyHmacSignature(
  request: Request,
  body: string,
  secretEnvVar: string,
  maxAgeSeconds: number = 300
): Promise<HmacAuthResult> {
  const signature = request.headers.get('x-webhook-signature');
  const timestamp = request.headers.get('x-webhook-timestamp');

  // Check secret is configured
  const secret = Deno.env.get(secretEnvVar);
  if (!secret) {
    console.error(`HMAC secret ${secretEnvVar} not configured`);
    return {
      authenticated: false,
      error: 'Authentication not configured',
      statusCode: 503,
    };
  }

  // Check signature header present
  if (!signature) {
    console.error('Missing x-webhook-signature header');
    return {
      authenticated: false,
      error: 'Missing signature',
      statusCode: 401,
    };
  }

  // Check timestamp header present
  if (!timestamp) {
    console.error('Missing x-webhook-timestamp header');
    return {
      authenticated: false,
      error: 'Missing timestamp',
      statusCode: 401,
    };
  }

  // Validate timestamp (prevent replay attacks)
  const requestTime = parseInt(timestamp, 10);
  const now = Math.floor(Date.now() / 1000);

  if (isNaN(requestTime)) {
    return {
      authenticated: false,
      error: 'Invalid timestamp format',
      statusCode: 401,
    };
  }

  if (Math.abs(now - requestTime) > maxAgeSeconds) {
    console.error(`Timestamp too old or in future: ${now - requestTime}s difference`);
    return {
      authenticated: false,
      error: 'Request expired',
      statusCode: 401,
    };
  }

  // Compute HMAC signature
  // Payload format: timestamp + "." + body
  const payload = `${timestamp}.${body}`;
  const hmac = createHmac('sha256', secret);
  hmac.update(payload);
  const computedSignature = hmac.digest('hex');

  // Constant-time comparison to prevent timing attacks
  if (!constantTimeCompare(signature, computedSignature)) {
    console.error('HMAC signature verification failed');
    return {
      authenticated: false,
      error: 'Invalid signature',
      statusCode: 401,
    };
  }

  return { authenticated: true };
}

/**
 * Generate HMAC signature for outgoing requests
 * (useful for testing or calling other protected endpoints)
 *
 * @param body - Request body
 * @param secret - HMAC secret
 * @returns { signature, timestamp }
 */
export function generateHmacSignature(body: string, secret: string): {
  signature: string;
  timestamp: string;
} {
  const timestamp = Math.floor(Date.now() / 1000).toString();
  const payload = `${timestamp}.${body}`;

  const hmac = createHmac('sha256', secret);
  hmac.update(payload);
  const signature = hmac.digest('hex');

  return { signature, timestamp };
}

/**
 * Constant-time string comparison to prevent timing attacks
 */
function constantTimeCompare(a: string, b: string): boolean {
  if (a.length !== b.length) {
    return false;
  }

  let result = 0;
  for (let i = 0; i < a.length; i++) {
    result |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }

  return result === 0;
}

/**
 * Middleware wrapper for HMAC-protected edge functions
 *
 * Usage:
 * ```typescript
 * serve(withHmacAuth(async (req) => {
 *   // Your handler logic
 * }, 'MY_SECRET_ENV_VAR'));
 * ```
 */
export function withHmacAuth(
  handler: (req: Request) => Promise<Response>,
  secretEnvVar: string,
  corsHeaders?: Record<string, string>
): (req: Request) => Promise<Response> {
  return async (req: Request): Promise<Response> => {
    // Handle CORS preflight
    // For HMAC-protected functions, CORS should be handled by caller or removed if internal-only
    if (req.method === 'OPTIONS') {
      return new Response(null, {
        headers: corsHeaders || {
          'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-webhook-signature, x-webhook-timestamp',
        },
      });
    }

    // Read body once
    const body = await req.text();

    // Verify HMAC
    const authResult = await verifyHmacSignature(req, body, secretEnvVar);

    if (!authResult.authenticated) {
      return new Response(
        JSON.stringify({ error: authResult.error }),
        {
          status: authResult.statusCode || 401,
          headers: {
            ...(corsHeaders || {}),
            'Content-Type': 'application/json',
          },
        }
      );
    }

    // Create new request with body for handler
    const newReq = new Request(req.url, {
      method: req.method,
      headers: req.headers,
      body: body,
    });

    return handler(newReq);
  };
}
