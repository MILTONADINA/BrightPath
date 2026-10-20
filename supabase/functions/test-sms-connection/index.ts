// Edge Function: Test SMS Connection
import { serve } from "../_shared/release-contained-serve.ts";

import { corsHeaders } from "../_shared/cors.ts";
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
import { probeSms } from "./probe.ts";

export async function handleTestSmsConnection(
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
      return new Response(JSON.stringify({ error: auth.error }), {
        status: auth.status,
        headers: {
          ...corsHeaders(req.headers.get("origin")),
          "Content-Type": "application/json",
        },
      });
    }

    // INV-SEC-041: durable per-caller rate limit before any provider probe.
    const limited = await rateLimit(
      req,
      "test-sms-connection",
      auth.userId,
    );
    if (limited) return limited;

    const body = await req.json().catch(() => ({}));

    // Prefer the credentials from the request body (the Settings SMS dialog
    // sends the creds the admin just typed: api_key/username for Africa's
    // Talking, account_sid/auth_token for Twilio). Falling back to the PLATFORM
    // env credentials is privileged: only a platform_admin may probe the
    // providers with the platform's OWN keys, so a non-admin caller MUST supply
    // the creds-to-test in the body and must never silently trigger an outbound
    // probe with the platform's keys.
    const hasBodyCreds = !!(
      body.api_key ||
      (body.account_sid && body.auth_token)
    );
    const mayUsePlatformCreds = hasBodyCreds
      ? false
      : await isPlatformAdmin(serviceClient(), auth.userId);

    // Probe every supported provider (Africa's Talking, Infobip AND Twilio) so
    // an Infobip-only deployment is not falsely reported as a failure and a
    // Twilio selection is genuinely validated.
    const result = await probeSms({
      africasTalkingKey: body.api_key ||
        (mayUsePlatformCreds
          ? Deno.env.get("AFRICASTALKING_API_KEY")
          : undefined),
      africasTalkingUsername: body.username ||
        (mayUsePlatformCreds
          ? Deno.env.get("AFRICASTALKING_USERNAME")
          : undefined),
      infobipKey: mayUsePlatformCreds
        ? Deno.env.get("INFOBIP_API_KEY")
        : undefined,
      infobipBaseUrl: mayUsePlatformCreds
        ? Deno.env.get("INFOBIP_BASE_URL")
        : undefined,
      twilioAccountSid: body.account_sid,
      twilioAuthToken: body.auth_token,
    });

    return new Response(JSON.stringify(result), {
      status: 200,
      headers: {
        ...corsHeaders(req.headers.get("origin")),
        "Content-Type": "application/json",
      },
    });
  } catch (error) {
    const outage = platformRoleOutageResponse(error, req);
    if (outage) return outage;
    console.error("SMS test error:", error);
    return new Response(
      JSON.stringify({ success: false, error: "Connection test failed" }),
      {
        status: 500,
        headers: {
          ...corsHeaders(req.headers.get("origin")),
          "Content-Type": "application/json",
        },
      },
    );
  }
}

if (import.meta.main) serve((req) => handleTestSmsConnection(req));
