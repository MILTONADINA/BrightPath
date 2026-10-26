// Edge Function: Test WhatsApp Connection
import { serve } from "../_shared/release-contained-serve.ts";

import { corsHeaders } from "../_shared/cors.ts";
import {
  authRefusalResponse,
  connectionTestJson,
  connectionTestRefusal,
} from "../_shared/connection-test-responses.ts";
import { platformRoleOutageResponse } from "../_shared/platform-role-outage.ts";
import {
  type ConnectionTestRateLimiter,
  connectionTestRateLimitResponse,
} from "../_shared/connection-test-rate-limit.ts";
import { maySubmitProbeCredentials } from "../_shared/connection-test-tenant-admin.ts";
import {
  isPlatformAdmin,
  serviceClient,
  verifyUser,
} from "../_shared/test-connection-auth.ts";
import { selectWhatsAppProbeCredentials } from "./tenant-probe.ts";

export async function handleTestWhatsappConnection(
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
      "test-whatsapp-connection",
      auth.userId,
    );
    if (limited) return limited;

    const body = await req.json().catch(() => ({}));
    const credentials = selectWhatsAppProbeCredentials(body, {
      accessToken: Deno.env.get("WHATSAPP_ACCESS_TOKEN"),
      phoneNumberId: Deno.env.get("WHATSAPP_PHONE_NUMBER_ID"),
    });
    if (credentials.kind === "invalid") {
      return connectionTestJson(req, 400, {
        error: "Both WhatsApp credentials are required",
      });
    }

    if (credentials.kind === "submitted") {
      // INV-SEC-043: submitted credentials need a tenant or platform admin.
      if (!(await maySubmitProbeCredentials(auth))) {
        return connectionTestRefusal(req, "forbidden");
      }
    } else if (!(await isPlatformAdmin(serviceClient(), auth.userId))) {
      // A body-less request would use the PLATFORM credential. Preserve the
      // R44 platform_admin gate for that privileged fallback.
      return connectionTestRefusal(req, "forbidden");
    }

    if (credentials.kind === "unconfigured") {
      return connectionTestJson(req, 200, {
        success: false,
        configured: false,
        message: "WhatsApp credentials not configured",
      });
    }

    // Test WhatsApp Business API
    try {
      const response = await fetch(
        // INV-SEC-044 (same class): a caller-supplied id never steers the path.
        `https://graph.facebook.com/v17.0/${
          encodeURIComponent(credentials.phoneNumberId)
        }`,
        {
          headers: { Authorization: `Bearer ${credentials.accessToken}` },
        },
      );

      if (response.ok) {
        return connectionTestJson(req, 200, {
          success: true,
          configured: true,
          message: "WhatsApp connection successful",
        });
      }
    } catch (e) {
      /* ignore connection test failure */
    }

    return connectionTestJson(req, 200, {
      success: false,
      configured: true,
      message: "WhatsApp connection test failed",
    });
  } catch (error) {
    const outage = platformRoleOutageResponse(error, req);
    if (outage) return outage;
    console.error("WhatsApp test error:", error);
    return connectionTestJson(req, 500, {
      success: false,
      error: "Connection test failed",
    });
  }
}

if (import.meta.main) serve((req) => handleTestWhatsappConnection(req));
