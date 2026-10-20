// Edge Function: Test Email Connection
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

export async function handleTestEmailConnection(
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
      "test-email-connection",
      auth.userId,
    );
    if (limited) return limited;

    // Probing the providers uses the PLATFORM env credentials — gate that
    // behind platform_admin. A non-admin caller must not silently trigger an
    // outbound probe with the platform's keys.
    if (!(await isPlatformAdmin(serviceClient(), auth.userId))) {
      return new Response(JSON.stringify({ error: "Forbidden" }), {
        status: 403,
        headers: {
          ...corsHeaders(req.headers.get("origin")),
          "Content-Type": "application/json",
        },
      });
    }

    const resendKey = Deno.env.get("RESEND_API_KEY");
    const sendgridKey = Deno.env.get("SENDGRID_API_KEY");

    if (!resendKey && !sendgridKey) {
      return new Response(
        JSON.stringify({
          success: false,
          configured: false,
          message: "No email provider configured",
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

    let provider = "";

    if (resendKey) {
      try {
        const response = await fetch("https://api.resend.com/domains", {
          headers: { Authorization: `Bearer ${resendKey}` },
        });
        if (response.ok) {
          provider = "resend";
        }
      } catch (e) {
        /* ignore connection test failure */
      }
    }

    if (!provider && sendgridKey) {
      try {
        const response = await fetch("https://api.sendgrid.com/v3/scopes", {
          headers: { Authorization: `Bearer ${sendgridKey}` },
        });
        if (response.ok) {
          provider = "sendgrid";
        }
      } catch (e) {
        /* ignore connection test failure */
      }
    }

    if (provider) {
      return new Response(
        JSON.stringify({
          success: true,
          configured: true,
          provider,
          message: "Email connection successful",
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

    return new Response(
      JSON.stringify({
        success: false,
        configured: true,
        message: "Email connection test failed",
      }),
      {
        status: 200,
        headers: {
          ...corsHeaders(req.headers.get("origin")),
          "Content-Type": "application/json",
        },
      },
    );
  } catch (error) {
    const outage = platformRoleOutageResponse(error, req);
    if (outage) return outage;
    console.error("Email test error:", error);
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

if (import.meta.main) serve((req) => handleTestEmailConnection(req));
