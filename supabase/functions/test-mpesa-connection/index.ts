// Edge Function: Test M-Pesa Connection
import { serve } from "../_shared/release-contained-serve.ts";

import { corsHeaders } from "../_shared/cors.ts";
import {
  authRefusalResponse,
  connectionTestJson,
  connectionTestRefusal,
} from "../_shared/connection-test-responses.ts";
import { maySubmitProbeCredentials } from "../_shared/connection-test-tenant-admin.ts";
import { platformRoleOutageResponse } from "../_shared/platform-role-outage.ts";
import {
  type ConnectionTestRateLimiter,
  connectionTestRateLimitResponse,
} from "../_shared/connection-test-rate-limit.ts";
import {
  isPlatformAdmin,
  serviceClient,
  verifyUser,
} from "../_shared/test-connection-auth.ts";

const PRINTABLE_ASCII = /^[\x20-\x7e]+$/;

export async function handleTestMpesaConnection(
  req: Request,
  rateLimit: ConnectionTestRateLimiter = connectionTestRateLimitResponse,
): Promise<Response> {
  if (req.method === "OPTIONS") {
    return new Response("ok", {
      headers: corsHeaders(req.headers.get("origin")),
    });
  }

  try {
    // AuthN: verify a real user (reject the anon key / a header-only check).
    const auth = await verifyUser(req);
    if ("error" in auth) {
      return authRefusalResponse(req, auth);
    }

    // INV-SEC-041: durable per-caller rate limit before any provider probe.
    const limited = await rateLimit(
      req,
      "test-mpesa-connection",
      auth.userId,
    );
    if (limited) return limited;

    // A JSON null/array/string body is not an object: treat it like the
    // unparseable-body case (empty) instead of throwing on property reads.
    const parsed = await req.json().catch(() => null);
    const body: Record<string, unknown> =
      parsed !== null && typeof parsed === "object" && !Array.isArray(parsed)
        ? parsed
        : {};

    // Prefer credentials from body (for testing new inputs); a caller who
    // supplies them must be a tenant or platform admin. The fallback to the
    // PLATFORM env credentials is privileged: only a platform role
    // (platform_admin or super_admin) may probe Safaricom with the platform's
    // own M-Pesa creds.
    // A credential is a string. A field that is PRESENT with any other value
    // (null, object, number, boolean) is a 400: only an absent field is not
    // supplied, and a non-string would otherwise be stringified into the
    // Safaricom Basic credentials ("[object Object]").
    const rawKey = body.consumer_key;
    const rawSecret = body.consumer_secret;
    if (
      (rawKey !== undefined && typeof rawKey !== "string") ||
      (rawSecret !== undefined && typeof rawSecret !== "string")
    ) {
      return connectionTestJson(req, 400, {
        success: false,
        error: "consumer_key and consumer_secret must be strings",
      });
    }
    // Blank (empty or whitespace-only) means not supplied; a supplied value is
    // used trimmed, so a padded paste cannot corrupt the Basic credentials.
    const bodyKey = rawKey === undefined || rawKey.trim() === ""
      ? null
      : rawKey.trim();
    const bodySecret = rawSecret === undefined || rawSecret.trim() === ""
      ? null
      : rawSecret.trim();
    const hasBodyCreds = bodyKey !== null && bodySecret !== null;
    // A half-supplied pair must never be completed from the platform's own
    // secret: that would send a mixed key/secret pair to Safaricom.
    if (!hasBodyCreds && (bodyKey !== null || bodySecret !== null)) {
      return connectionTestJson(req, 400, {
        success: false,
        error: "consumer_key and consumer_secret must be supplied together",
      });
    }
    // Printable ASCII only: btoa() throws on a non-Latin1 value, and an
    // OAuth consumer key/secret never contains one. Refused 400 for every
    // caller before any role lookup or provider request, never a 500.
    if (
      (bodyKey !== null && !PRINTABLE_ASCII.test(bodyKey)) ||
      (bodySecret !== null && !PRINTABLE_ASCII.test(bodySecret))
    ) {
      return connectionTestJson(req, 400, {
        success: false,
        error: "consumer_key and consumer_secret must be printable ASCII",
      });
    }
    // Environment is explicit or fail-safe: only the exact strings "production"
    // and "sandbox" are accepted, is_sandbox must be a boolean, and a request
    // that OMITS both keys probes the SANDBOX host, so an omitted or mistyped
    // value can never reach production. A key is PRESENT when it is not
    // undefined, so an explicit null is a 400, not an omission. Validated for
    // every caller before any role lookup or provider request.
    const requestedEnvironment = body.environment;
    const requestedSandbox = body.is_sandbox;
    if (
      (requestedEnvironment !== undefined &&
        requestedEnvironment !== "production" &&
        requestedEnvironment !== "sandbox") ||
      (requestedSandbox !== undefined && typeof requestedSandbox !== "boolean")
    ) {
      return connectionTestJson(req, 400, {
        success: false,
        error:
          'environment must be "production" or "sandbox" and is_sandbox a boolean',
      });
    }
    const environment: "production" | "sandbox" =
      requestedEnvironment === "production" ||
        requestedEnvironment === "sandbox"
        ? requestedEnvironment
        : requestedSandbox === false
        ? "production"
        : "sandbox";
    // INV-SEC-043: caller-supplied credentials are probed only for a tenant or
    // platform administrator; the platform's own credentials only for a
    // platform administrator.
    // A caller with no credentials of their own who is not a platform
    // administrator is refused 403 (like sms and whatsapp), not told
    // `configured: false` (INV-SEC-038 item 2).
    let mayUsePlatformCreds = false;
    if (hasBodyCreds) {
      if (!(await maySubmitProbeCredentials(auth))) {
        return connectionTestRefusal(req, "forbidden");
      }
    } else {
      if (!(await isPlatformAdmin(serviceClient(), auth.userId))) {
        return connectionTestRefusal(req, "forbidden");
      }
      mayUsePlatformCreds = true;
    }

    const consumerKey = bodyKey ??
      (mayUsePlatformCreds ? Deno.env.get("MPESA_CONSUMER_KEY") : undefined);
    const consumerSecret = bodySecret ??
      (mayUsePlatformCreds ? Deno.env.get("MPESA_CONSUMER_SECRET") : undefined);

    if (!consumerKey || !consumerSecret) {
      return connectionTestJson(req, 200, {
        success: false,
        configured: false,
        message: "M-Pesa credentials not configured",
        environment: "simulation",
      });
    }

    const baseUrl = environment === "production"
      ? "https://api.safaricom.co.ke"
      : "https://sandbox.safaricom.co.ke";

    // Test by getting access token
    // Only a failure of the Safaricom request itself (network error, non-JSON
    // 200) is a connection-test result (200), like the other four handlers;
    // everything before it is authentication/authorization and falls through
    // to the catch below.
    const failure = () =>
      connectionTestJson(req, 200, {
        success: false,
        configured: true,
        environment,
        message: "M-Pesa connection failed",
        error: "Connection test failed",
      });
    let response: Response;
    let data: { expires_in?: unknown } | null = null;
    try {
      // Only body-supplied credentials are validated as printable ASCII
      // above. A non-Latin1 platform env value makes btoa throw here, which
      // the catch below turns into the 200 failure() result, never a 500.
      const authString = btoa(`${consumerKey}:${consumerSecret}`);
      response = await fetch(
        `${baseUrl}/oauth/v1/generate?grant_type=client_credentials`,
        {
          method: "GET",
          headers: {
            Authorization: `Basic ${authString}`,
          },
        },
      );
      if (response.ok) data = await response.json();
    } catch (error) {
      console.error("M-Pesa connection test error:", error);
      return failure();
    }

    if (response.ok) {
      return connectionTestJson(req, 200, {
        success: true,
        configured: true,
        environment,
        message: "M-Pesa connection successful",
        token_expires_in: data?.expires_in,
      });
    } else {
      // Do NOT reflect the raw Safaricom error text back to the caller — log it
      // server-side and return a generic failure.
      const detail = await response.text().catch(() => "");
      console.error("M-Pesa connection test failed:", response.status, detail);
      return failure();
    }
  } catch (error) {
    const outage = platformRoleOutageResponse(error, req);
    if (outage) return outage;
    console.error("M-Pesa test error:", error);
    return connectionTestJson(req, 500, {
      success: false,
      error: "Connection test failed",
    });
  }
}

if (import.meta.main) serve((req) => handleTestMpesaConnection(req));
