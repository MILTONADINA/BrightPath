// Edge Function: Test WhatsApp Connection
import { serve } from "../_shared/release-contained-serve.ts";

import { corsHeaders } from "../_shared/cors.ts";
import { platformRoleOutageResponse } from "../_shared/platform-role-outage.ts";
import {
  type ConnectionTestRateLimiter,
  connectionTestRateLimitResponse,
} from "../_shared/connection-test-rate-limit.ts";
import { isDisabledProfileStatus } from "../_shared/profile-access.ts";
import {
  isPlatformAdmin,
  serviceClient,
  verifyUser,
} from "../_shared/test-connection-auth.ts";
import {
  canProbeTenantWhatsApp,
  selectWhatsAppProbeCredentials,
} from "./tenant-probe.ts";

function readOutageResponse(req: Request): Response {
  return new Response(
    JSON.stringify({ error: "Authorization check unavailable; please retry" }),
    {
      status: 503,
      headers: {
        ...corsHeaders(req.headers.get("origin")),
        "Content-Type": "application/json",
      },
    },
  );
}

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
      // INV-CONTRACT-008: `profiles` has NO `deleted_at` column — not in the
      // applied baseline (backend/prisma/migrations/0_baseline/migration.sql
      // :4914), not in applied-ddl.sql, and not in any pending migration. Its
      // soft-delete column is `archived_at`, and its lifecycle state is
      // `status` (the same pair get-network-usage was corrected to). Filtering
      // on the phantom column made PostgREST answer 42703, so `profileError`
      // was ALWAYS truthy and this branch 403'd every school admin who tried to
      // test their own WhatsApp integration — only platform admins, who never
      // reach this block, could use the function at all.
      const { data: profile, error: profileError } = await adminClient
        .from("profiles")
        .select("tenant_id, status")
        .eq("id", auth.userId)
        .is("archived_at", null)
        .maybeSingle();
      // INV-SEC-040: a resolved read error is an outage (503), not a verdict.
      if (profileError) return readOutageResponse(req);
      const tenantId = profile?.tenant_id as string | null | undefined;
      if (!tenantId || isDisabledProfileStatus(profile?.status)) {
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
        .eq("tenant_id", tenantId)
        // Tenant-level probe: only a tenant-wide grant qualifies. A school-
        // scoped row (user_roles.organization_id, renamed from school_id by
        // migration 20260504000001) never authorises it (INV-SEC-039 stance).
        .is("organization_id", null);
      if (rolesError) return readOutageResponse(req);
      if (!canProbeTenantWhatsApp(roles)) {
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
    const outage = platformRoleOutageResponse(error, req);
    if (outage) return outage;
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
}

if (import.meta.main) serve((req) => handleTestWhatsappConnection(req));
