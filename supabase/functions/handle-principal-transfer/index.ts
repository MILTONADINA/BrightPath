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

    // The table stores lowercase status values ('pending'/'approved'/'rejected',
    // baseline default 'pending'). Map the API decision to the persisted casing.
    const status = String(decision).toUpperCase() === "APPROVED" ? "approved" : "rejected";

    // Get the transfer request — scoped to the caller's tenant so a tenant-A
    // user can never act on (or even probe) a tenant-B request id. Match the
    // real 'pending' status so the lookup can actually find open requests.
    const { data: request, error: reqError } = await supabase
      .from("principal_transfer_requests")
      .select("*")
      .eq("id", requestId)
      .eq("tenant_id", callerTenantId)
      .eq("status", "pending")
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
    if (status === "approved") {
      // The outgoing principal is recorded on the request itself
      // (from_principal_id) — no need to guess "the" current principal.
      // Retire them if requested: demote their principal user_roles row to
      // teacher AND flag the profile inactive (profiles uses `status`, there is
      // no `is_active`). Every write's error is checked so a failed demotion
      // ABORTS the transfer rather than leaving two active principals.
      if (retirePrevious) {
        const prevId = request.from_principal_id;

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

      // Promote the incoming principal. to_principal_id is already an existing
      // in-tenant user id (FK to auth.users, request created in-tenant), so we
      // grant them the principal role directly — no invite-by-email flow.
      // Idempotent: only insert the principal role if they don't already hold
      // it in this tenant (user_roles has no organization_id; its unique key is
      // user_id+tenant_id+school_id+role, and school_id is null here).
      const newPrincipalId = request.to_principal_id;

      const { data: existingPrincipalRole } = await supabase
        .from("user_roles")
        .select("id")
        .eq("user_id", newPrincipalId)
        .eq("tenant_id", request.tenant_id)
        .eq("role", "principal")
        .maybeSingle();

      if (!existingPrincipalRole) {
        const { error: promoteErr } = await supabase
          .from("user_roles")
          .insert({
            user_id: newPrincipalId,
            tenant_id: request.tenant_id,
            role: "principal",
          });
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
      }
    }

    // Flip the request status LAST — only after retire + promote have all
    // succeeded (approved) or immediately for a rejected decision (no mutations).
    // The schema records the decider via approved_by/approved_at (there is no
    // decided_by/decided_at); we capture the error so a failed finalize surfaces
    // rather than reporting success:true over an unpersisted decision.
    const { error: finalizeErr } = await supabase
      .from("principal_transfer_requests")
      .update({
        status,
        approved_by: user.id,
        approved_at: new Date().toISOString(),
      })
      .eq("id", requestId)
      .eq("tenant_id", callerTenantId);

    if (finalizeErr) {
      return new Response(
        JSON.stringify({ error: "Failed to finalize transfer request" }),
        {
          status: 500,
          headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
        },
      );
    }

    return new Response(
      JSON.stringify({
        success: true,
        decision: status,
        message: `Transfer request ${status}`,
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
