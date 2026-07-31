// Edge Function: Test WhatsApp Connection
import { serve } from "https://deno.land/std@0.220.0/http/server.ts";

import { corsHeaders } from "../_shared/cors.ts";
import {
  isPlatformAdmin,
  serviceClient,
  verifyUser,
} from "../_shared/test-connection-auth.ts";
import {
  canProbeTenantWhatsApp,
  selectWhatsAppProbeCredentials,
} from "./tenant-probe.ts";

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

    const body = await req.json().catch(() => ({}));
    const credentials = selectWhatsAppProbeCredentials(body, {
      accessToken: Deno.env.get("WHATSAPP_ACCESS_TOKEN"),
      phoneNumberId: Deno.env.get("WHATSAPP_PHONE_NUMBER_ID"),
    });
    if (credentials.kind === "invalid") {
      return new Response(
        JSON.stringify({ error: "Both WhatsApp credentials are required" }),
        {
          status: 400,
          headers: {
            ...corsHeaders(req.headers.get("origin")),
            "Content-Type": "application/json",
          },
        },
      );
    }

    const adminClient = serviceClient();
    const platformAdmin = await isPlatformAdmin(adminClient, auth.userId);

    if (credentials.kind === "submitted" && !platformAdmin) {
      const { data: profile, error: profileError } = await adminClient
        .from("profiles")
        .select("tenant_id")
        .eq("id", auth.userId)
        .is("deleted_at", null)
        .maybeSingle();
      const tenantId = profile?.tenant_id as string | null | undefined;
      if (profileError || !tenantId) {
        return new Response(JSON.stringify({ error: "Forbidden" }), {
          status: 403,
          headers: {
            ...corsHeaders(req.headers.get("origin")),
            "Content-Type": "application/json",
          },
        });
      }

      const { data: roles, error: rolesError } = await adminClient
        .from("user_roles")
        .select("role")
        .eq("user_id", auth.userId)
        .eq("tenant_id", tenantId);
      if (rolesError || !canProbeTenantWhatsApp(roles)) {
        return new Response(JSON.stringify({ error: "Forbidden" }), {
          status: 403,
          headers: {
            ...corsHeaders(req.headers.get("origin")),
            "Content-Type": "application/json",
          },
        });
      }
    } else if (!platformAdmin) {
      // A body-less request would use the PLATFORM credential. Preserve the
      // R44 platform_admin gate for that privileged fallback.
      return new Response(JSON.stringify({ error: "Forbidden" }), {
        status: 403,
        headers: {
          ...corsHeaders(req.headers.get("origin")),
          "Content-Type": "application/json",
        },
      });
    }

    if (credentials.kind === "unconfigured") {
      return new Response(
        JSON.stringify({
          success: false,
          configured: false,
          message: "WhatsApp credentials not configured",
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

    // Test WhatsApp Business API
    try {
      const response = await fetch(
        `https://graph.facebook.com/v17.0/${credentials.phoneNumberId}`,
        {
          headers: { Authorization: `Bearer ${credentials.accessToken}` },
        },
      );

      if (response.ok) {
        return new Response(
          JSON.stringify({
            success: true,
            configured: true,
            message: "WhatsApp connection successful",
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
    } catch (e) {
      /* ignore connection test failure */
    }

    return new Response(
      JSON.stringify({
        success: false,
        configured: true,
        message: "WhatsApp connection test failed",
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
    console.error("WhatsApp test error:", error);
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
});
