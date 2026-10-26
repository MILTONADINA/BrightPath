// Edge Function: Test M-Pesa Connection
import { serve } from "../_shared/release-contained-serve.ts";

import { corsHeaders } from "../_shared/cors.ts";
import {
  isPlatformAdmin,
  PlatformRoleLookupUnavailableError,
  serviceClient,
  verifyUser,
} from "../_shared/test-connection-auth.ts";

serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", {
      headers: corsHeaders(req.headers.get("origin")),
    });
  }

  try {
    // AuthN: verify a real user (reject the anon key / a header-only check).
    const auth = await verifyUser(req);
    if ("error" in auth) {
      return new Response(JSON.stringify({ error: auth.error }), {
        status: auth.status,
        headers: {
          ...corsHeaders(req.headers.get("origin")),
          "Content-Type": "application/json",
        },
      });
    }

    // A JSON null/array/string body is not an object: treat it like the
    // unparseable-body case (empty) instead of throwing on property reads.
    const parsed = await req.json().catch(() => null);
    const body: Record<string, unknown> =
      parsed !== null && typeof parsed === "object" && !Array.isArray(parsed)
        ? parsed
        : {};

    // Prefer credentials from body (for testing new inputs). The fallback to the
    // PLATFORM env credentials is privileged: only a platform role
    // (platform_admin or super_admin) may probe
    // Safaricom with the platform's own M-Pesa creds. A non-admin caller MUST
    // supply the creds-to-test in the body.
    // A credential is a string. A present, non-null value of any other type
    // (object, number, boolean) is a 400: it would otherwise be stringified
    // into the Safaricom Basic credentials ("[object Object]").
    const rawKey = body.consumer_key ?? null;
    const rawSecret = body.consumer_secret ?? null;
    if (
      (rawKey !== null && typeof rawKey !== "string") ||
      (rawSecret !== null && typeof rawSecret !== "string")
    ) {
      return new Response(
        JSON.stringify({
          success: false,
          error: "consumer_key and consumer_secret must be strings",
        }),
        {
          status: 400,
          headers: {
            ...corsHeaders(req.headers.get("origin")),
            "Content-Type": "application/json",
          },
        },
      );
    }
    // Blank (empty or whitespace-only) means not supplied; a supplied value is
    // used trimmed, so a padded paste cannot corrupt the Basic credentials.
    const bodyKey = rawKey === null || rawKey.trim() === ""
      ? null
      : rawKey.trim();
    const bodySecret = rawSecret === null || rawSecret.trim() === ""
      ? null
      : rawSecret.trim();
    const hasBodyCreds = bodyKey !== null && bodySecret !== null;
    // A half-supplied pair must never be completed from the platform's own
    // secret: that would send a mixed key/secret pair to Safaricom.
    if (!hasBodyCreds && (bodyKey !== null || bodySecret !== null)) {
      return new Response(
        JSON.stringify({
          success: false,
          error: "consumer_key and consumer_secret must be supplied together",
        }),
        {
          status: 400,
          headers: {
            ...corsHeaders(req.headers.get("origin")),
            "Content-Type": "application/json",
          },
        },
      );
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
      return new Response(
        JSON.stringify({
          success: false,
          error:
            'environment must be "production" or "sandbox" and is_sandbox a boolean',
        }),
        {
          status: 400,
          headers: {
            ...corsHeaders(req.headers.get("origin")),
            "Content-Type": "application/json",
          },
        },
      );
    }
    const environment: "production" | "sandbox" =
      requestedEnvironment === "production" ||
        requestedEnvironment === "sandbox"
        ? requestedEnvironment
        : requestedSandbox === false
        ? "production"
        : "sandbox";
    let mayUsePlatformCreds = hasBodyCreds;
    if (!hasBodyCreds) {
      mayUsePlatformCreds = await isPlatformAdmin(serviceClient(), auth.userId);
    }

    const consumerKey = bodyKey ??
      (mayUsePlatformCreds ? Deno.env.get("MPESA_CONSUMER_KEY") : undefined);
    const consumerSecret = bodySecret ??
      (mayUsePlatformCreds ? Deno.env.get("MPESA_CONSUMER_SECRET") : undefined);

    if (!consumerKey || !consumerSecret) {
      return new Response(
        JSON.stringify({
          success: false,
          configured: false,
          message: "M-Pesa credentials not configured",
          environment: "simulation",
        }),
        {
          status: 200,
          headers: {
            ...corsHeaders(req.headers.get("origin")),
            "Content-Type": "application/json",
          },
        },
      );
    }

    const baseUrl = environment === "production"
      ? "https://api.safaricom.co.ke"
      : "https://sandbox.safaricom.co.ke";

    // Test by getting access token
    const authString = btoa(`${consumerKey}:${consumerSecret}`);
    const response = await fetch(
      `${baseUrl}/oauth/v1/generate?grant_type=client_credentials`,
      {
        method: "GET",
        headers: {
          Authorization: `Basic ${authString}`,
        },
      },
    );

    if (response.ok) {
      const data = await response.json();
      return new Response(
        JSON.stringify({
          success: true,
          configured: true,
          environment,
          message: "M-Pesa connection successful",
          token_expires_in: data.expires_in,
        }),
        {
          status: 200,
          headers: {
            ...corsHeaders(req.headers.get("origin")),
            "Content-Type": "application/json",
          },
        },
      );
    } else {
      // Do NOT reflect the raw Safaricom error text back to the caller — log it
      // server-side and return a generic failure.
      const detail = await response.text().catch(() => "");
      console.error("M-Pesa connection test failed:", response.status, detail);
      return new Response(
        JSON.stringify({
          success: false,
          configured: true,
          environment,
          message: "M-Pesa connection failed",
          error: "Connection test failed",
        }),
        {
          status: 200,
          headers: {
            ...corsHeaders(req.headers.get("origin")),
            "Content-Type": "application/json",
          },
        },
      );
    }
  } catch (error) {
    console.error("M-Pesa test error:", error);
    return new Response(
      JSON.stringify({
        success: false,
        message: "Connection test failed",
        error: "Connection test failed",
      }),
      {
        status: error instanceof PlatformRoleLookupUnavailableError ? 503 : 500,
        headers: {
          ...corsHeaders(req.headers.get("origin")),
          "Content-Type": "application/json",
        },
      },
    );
  }
});
