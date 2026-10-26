// Edge Function: Test SMS Connection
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
import { selectSmsCredentials } from "./credentials.ts";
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
      return authRefusalResponse(req, auth);
    }

    // INV-SEC-041: durable per-caller rate limit before any provider probe.
    const limited = await rateLimit(
      req,
      "test-sms-connection",
      auth.userId,
    );
    if (limited) return limited;

    const selection = selectSmsCredentials(await req.json().catch(() => ({})));
    if (selection.kind === "invalid") {
      return connectionTestJson(req, 400, {
        success: false,
        error:
          "Supply api_key (with optional username) or account_sid with auth_token",
      });
    }

    // Credentials from the request body (the Settings SMS dialog sends the
    // creds the admin just typed) are probed only for a tenant or platform
    // admin (INV-SEC-043). Falling back to the PLATFORM env credentials is
    // privileged: only a platform_admin may probe the providers with the
    // platform's OWN keys, so a non-admin caller must never silently trigger
    // an outbound probe with them.
    if (selection.kind === "submitted") {
      if (!(await maySubmitProbeCredentials(auth))) {
        return connectionTestRefusal(req, "forbidden");
      }
      // Probe exactly what was supplied; never complete it from the platform.
      const supplied = selection.credentials;
      const result = await probeSms({
        africasTalkingKey: supplied.api_key,
        africasTalkingUsername: supplied.username,
        twilioAccountSid: supplied.account_sid,
        twilioAuthToken: supplied.auth_token,
      });
      return connectionTestJson(req, 200, result);
    }

    if (!(await isPlatformAdmin(serviceClient(), auth.userId))) {
      return connectionTestRefusal(req, "forbidden");
    }

    // Probe every platform-configured provider (Africa's Talking AND Infobip;
    // no Twilio platform key exists) so an Infobip-only deployment is not
    // falsely reported as a failure.
    const result = await probeSms({
      africasTalkingKey: Deno.env.get("AFRICASTALKING_API_KEY"),
      africasTalkingUsername: Deno.env.get("AFRICASTALKING_USERNAME"),
      infobipKey: Deno.env.get("INFOBIP_API_KEY"),
      infobipBaseUrl: Deno.env.get("INFOBIP_BASE_URL"),
    });

    return connectionTestJson(req, 200, result);
  } catch (error) {
    const outage = platformRoleOutageResponse(error, req);
    if (outage) return outage;
    console.error("SMS test error:", error);
    return connectionTestJson(req, 500, {
      success: false,
      error: "Connection test failed",
    });
  }
}

if (import.meta.main) serve((req) => handleTestSmsConnection(req));
