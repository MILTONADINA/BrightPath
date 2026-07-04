// Edge Function: Handle Principal Transfer
import { serve } from "https://deno.land/std@0.220.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

import { corsHeaders } from "../_shared/cors.ts";
import { authorizeTransfer, highestTransferRole } from "./authz.ts";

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

    // Resolve the caller's tenant from their profile and their role from the
    // canonical user_roles table (profiles has NO `role` column — roles live
    // in user_roles). Both are keyed by the JWT user.id, never trusted from
    // the request body.
    const { data: callerProfile } = await supabase
      .from("profiles")
      .select("tenant_id")
      .eq("id", user.id)
      .single();

    const callerTenantId = callerProfile?.tenant_id;

    // Pick the caller's most-privileged role within their tenant.
    const { data: callerRoles } = await supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", user.id)
      .eq("tenant_id", callerTenantId);

    const caller = {
      tenantId: callerTenantId,
      role: highestTransferRole((callerRoles ?? []).map((r) => r.role)),
    };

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

    // NOTE: the request status is flipped LAST (after the role mutations below),
    // not here — so any mid-flow failure leaves it PENDING and re-drivable
    // rather than orphaning the tenant with zero principals + a stuck APPROVED
    // request the re-run guard (status='PENDING') can never re-drive.
    if (decision === "APPROVED") {
      // Get current principal — roles live in user_roles, NOT profiles.role.
      const { data: currentPrincipalRole } = await supabase
        .from("user_roles")
        .select("user_id")
        .eq("tenant_id", request.tenant_id)
        .eq("role", "principal")
        .maybeSingle();

      // Retire current principal if requested (tenant-scoped — the id was
      // already resolved within request.tenant_id, this re-affirms it).
      // Demotion = swap the principal user_roles row to teacher AND flag the
      // profile inactive (profiles uses `status`, there is no `is_active`).
      // Every write's error is checked so a failed demotion ABORTS the
      // transfer rather than silently leaving two active principals.
      if (retirePrevious && currentPrincipalRole) {
        const prevId = currentPrincipalRole.user_id;

        const { error: roleErr } = await supabase
          .from("user_roles")
          .update({ role: "teacher" })
          .eq("user_id", prevId)
          .eq("tenant_id", request.tenant_id)
          .eq("role", "principal");

        const { error: statusErr } = await supabase
          .from("profiles")
          .update({ status: "inactive" })
          .eq("id", prevId)
          .eq("tenant_id", request.tenant_id);

        if (roleErr || statusErr) {
          return new Response(
            JSON.stringify({ error: "Failed to retire current principal" }),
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
        // Promote to principal role (tenant unchanged — already in-tenant).
        // Roles live in user_roles, NOT profiles.role; upsert keyed by the
        // table's unique (user_id, tenant_id, organization_id, role) so a
        // re-run is idempotent. Errors abort the transfer.
        const { error: promoteErr } = await supabase
          .from("user_roles")
          .upsert(
            {
              user_id: newPrincipalId,
              tenant_id: request.tenant_id,
              role: "principal",
            },
            { onConflict: "user_id,tenant_id,organization_id,role" },
          );
        if (promoteErr) {
          return new Response(
            JSON.stringify({ error: "Failed to promote new principal" }),
            {
              status: 500,
              headers: {
                ...corsHeaders(req.headers.get("origin")),
                "Content-Type": "application/json",
              },
            },
          );
        }
      } else {
        // Create invitation for new principal
        const token =
          crypto.randomUUID() + crypto.randomUUID().replace(/-/g, "");
        const { error: inviteErr } = await supabase
          .from("user_invitations")
          .insert({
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
        // Abort (leaving the request PENDING) if the invite didn't persist —
        // otherwise we'd flip to APPROVED with the old principal retired and no
        // new principal invited, and report success:true.
        if (inviteErr) {
          return new Response(
            JSON.stringify({ error: "Failed to invite new principal" }),
            {
              status: 500,
              headers: {
                ...corsHeaders(req.headers.get("origin")),
                "Content-Type": "application/json",
              },
            },
          );
        }

        // Send invitation email (best-effort — the invite row is the source of
        // truth; a failed email doesn't orphan state).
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

    // Flip the request status LAST — only after retire + promote/invite have all
    // succeeded (APPROVED) or immediately for a REJECTED decision (no mutations).
    await supabase
      .from("principal_transfer_requests")
      .update({
        status: decision,
        decided_by: user.id,
        decided_at: new Date().toISOString(),
      })
      .eq("id", requestId)
      .eq("tenant_id", callerTenantId);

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
