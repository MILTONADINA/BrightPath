// Edge Function: Handle Principal Transfer
import { serve } from "https://deno.land/std@0.220.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

import { corsHeaders } from "../_shared/cors.ts";
import { authorizeTransfer } from "./authz.ts";

interface TransferRequest {
  requestId: string;
  decision: "APPROVED" | "REJECTED";
  retirePrevious?: boolean;
}

serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders(req.headers.get("origin")) });
  }

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(JSON.stringify({ error: "Missing authorization" }), {
        status: 401,
        headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
      });
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseAnonKey =
      Deno.env.get("SUPABASE_ANON_KEY") ?? Deno.env.get("SUPABASE_PUBLISHABLE_KEY")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

    // R8-13: VERIFY the JWT with the caller's token (header presence is NOT
    // authentication). This is a privileged role transfer — demoting a sitting
    // principal and escalating an arbitrary email to principal — so we must
    // (a) confirm the caller is a real user, (b) confirm the caller is an
    // admin/owner/principal, and (c) confirm the caller belongs to the SAME
    // tenant as the transfer request. The service-role client below bypasses
    // RLS, so isolation MUST be enforced in code (mirrors F-015 get-network-usage).
    const authClient = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } },
    });
    const {
      data: { user },
      error: userErr,
    } = await authClient.auth.getUser();
    if (userErr || !user) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
      });
    }

    // Service-role client used ONLY after the caller is authenticated and
    // authorized below.
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // Resolve the caller's tenant + role from their profile (single source of
    // truth, keyed by the JWT user.id — never trusted from the request body).
    const { data: callerProfile } = await supabase
      .from("profiles")
      .select("tenant_id, role")
      .eq("id", user.id)
      .single();

    const callerTenantId = callerProfile?.tenant_id;
    const caller = { tenantId: callerTenantId, role: callerProfile?.role };

    // Role gate (tenant match is re-affirmed against the loaded request below).
    const roleGate = authorizeTransfer(caller, callerTenantId);
    if (!roleGate.ok) {
      return new Response(JSON.stringify({ error: roleGate.error }), {
        status: roleGate.status,
        headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
      });
    }

    const body: TransferRequest = await req.json();
    const { requestId, decision, retirePrevious } = body;

    // Get the transfer request — scoped to the caller's tenant so a tenant-A
    // user can never act on (or even probe) a tenant-B request id.
    const { data: request, error: reqError } = await supabase
      .from("principal_transfer_requests")
      .select("*")
      .eq("id", requestId)
      .eq("tenant_id", callerTenantId)
      .eq("status", "PENDING")
      .single();

    if (reqError || !request) {
      return new Response(
        JSON.stringify({ error: "Request not found or not pending" }),
        {
          status: 404,
          headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
        }
      );
    }

    // Final authorization re-check against the loaded request's tenant
    // (defense in depth — the query above already scoped to callerTenantId).
    const authz = authorizeTransfer(caller, request.tenant_id);
    if (!authz.ok) {
      return new Response(JSON.stringify({ error: authz.error }), {
        status: authz.status,
        headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
      });
    }

    // Update request status (tenant-scoped — defense in depth).
    await supabase
      .from("principal_transfer_requests")
      .update({
        status: decision,
        decided_by: user.id,
        decided_at: new Date().toISOString(),
      })
      .eq("id", requestId)
      .eq("tenant_id", callerTenantId);

    if (decision === "APPROVED") {
      // Get current principal
      const { data: currentPrincipal } = await supabase
        .from("profiles")
        .select("id")
        .eq("tenant_id", request.tenant_id)
        .eq("role", "principal")
        .single();

      // Retire current principal if requested (tenant-scoped — the id was
      // already resolved within request.tenant_id, this re-affirms it).
      if (retirePrevious && currentPrincipal) {
        await supabase
          .from("profiles")
          .update({ role: "teacher", is_active: true })
          .eq("id", currentPrincipal.id)
          .eq("tenant_id", request.tenant_id);
      }

      // Find or create new principal user
      let newPrincipalId: string | null = null;

      // R8-13: only promote an account that ALREADY belongs to this tenant.
      // Scoping the lookup to request.tenant_id (== callerTenantId) prevents
      // re-homing a pre-existing account from another tenant into this one
      // (the same cross-tenant takeover pattern as R8-22). A brand-new email
      // is handled by the invitation branch below.
      const { data: existingUser } = await supabase
        .from("profiles")
        .select("id")
        .eq("email", request.new_email.toLowerCase())
        .eq("tenant_id", request.tenant_id)
        .maybeSingle();

      if (existingUser) {
        newPrincipalId = existingUser.id;
        // Update to principal role (tenant unchanged — already in-tenant).
        await supabase
          .from("profiles")
          .update({ role: "principal" })
          .eq("id", newPrincipalId)
          .eq("tenant_id", request.tenant_id);
      } else {
        // Create invitation for new principal
        const token =
          crypto.randomUUID() + crypto.randomUUID().replace(/-/g, "");
        await supabase.from("invitations").insert({
          email: request.new_email.toLowerCase(),
          role: "principal",
          tenant_id: request.tenant_id,
          invited_by: user.id,
          token,
          status: "pending",
          expires_at: new Date(
            Date.now() + 7 * 24 * 60 * 60 * 1000
          ).toISOString(),
        });

        // Send invitation email
        await supabase.functions.invoke("send-invitation-email", {
          body: {
            email: request.new_email,
            invitation_url: `${Deno.env.get(
              "FRONTEND_URL"
            )}/accept-invitation?token=${token}`,
            role: "principal",
          },
        });
      }
    }

    return new Response(
      JSON.stringify({
        success: true,
        decision,
        message: `Transfer request ${decision.toLowerCase()}`,
      }),
      {
        status: 200,
        headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
      }
    );
  } catch (error) {
    console.error("Principal transfer error:", error);
    return new Response(
      JSON.stringify({ error: "Transfer failed" }),
      {
        status: 500,
        headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
      }
    );
  }
});
