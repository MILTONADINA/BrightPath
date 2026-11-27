// Edge Function: Sync Bank Account
import { serve } from "../_shared/release-contained-serve.ts";
import { createClient } from "npm:@supabase/supabase-js@2.108.1";
import { bankIntegrationUnavailable } from "../_shared/bank-integration.ts";
import { resolveCallerTenant } from "../_shared/supabase-client.ts";
import { normalizeRole } from "../_shared/invitation-roles.ts";

import { corsHeaders } from "../_shared/cors.ts";

interface SyncRequest {
  accountId: string;
}

serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", {
      headers: corsHeaders(req.headers.get("origin")),
    });
  }

  try {
    // Derive the tenant from the authenticated JWT — never from the body
    // (a service-role read/write keyed by a body tenantId is a cross-tenant IDOR).
    const caller = await resolveCallerTenant(req);
    if ("error" in caller) {
      return new Response(JSON.stringify({ error: caller.error }), {
        status: caller.status,
        headers: {
          ...corsHeaders(req.headers.get("origin")),
          "Content-Type": "application/json",
        },
      });
    }
    const tenantId = caller.tenantId;

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // FAIL CLOSED: bank-account integration is a finance operation. Roles live
    // in the canonical user_roles table (the profiles table has NO `role`
    // column), keyed by the JWT user.id and scoped to the resolved tenant.
    //
    // INV-TENANCY-002: `user_roles` rows are SCHOOL-scoped and a tenant holds
    // many schools, so a capability and the organization it applies to must come
    // from the SAME role row. `bank_accounts` carries `tenant_id` and NO
    // `organization_id` (schema.prisma:6600-6618) — the record is tenant-wide,
    // so only a tenant-wide grant (a role row with `organization_id IS NULL`)
    // may authorize it. Without `.is("organization_id", null)` a school-A bursar
    // passed this gate and reached every bank record in the tenant, which even
    // with the sync itself unimplemented is a 404-vs-200 existence oracle over
    // the tenant's bank accounts. This is the shape the sibling billing
    // functions already use (create-stripe-payment-intent:134).
    const { data: callerRoles, error: callerRolesError } = await supabase
      .from("user_roles")
      .select("role, organization_id")
      .eq("user_id", caller.userId)
      .eq("tenant_id", tenantId)
      .is("organization_id", null);

    // supabase-js RESOLVES with { error } and never throws. A failed read is an
    // outage, not an answer: 503 so a retry is possible, rather than a 403 that
    // reads to the caller as a permission decision.
    if (callerRolesError) {
      return new Response(
        JSON.stringify({
          error: "Could not verify authorization; please retry",
        }),
        {
          status: 503,
          headers: {
            ...corsHeaders(req.headers.get("origin")),
            "Content-Type": "application/json",
          },
        },
      );
    }

    const FINANCE_ADMIN_ROLES = [
      "admin",
      "school_admin",
      "principal",
      "owner",
      "finance",
      "bursar",
    ];
    // INV-AUTHZ-002: compare CANONICAL roles. `user_roles.role` is free-form and
    // the backend admits school_owner / head_teacher / headmaster / headmistress
    // / finance_officer / accountant / university_bursar through
    // normalizeRole; comparing the RAW string rejected those spellings with a 403
    // on a tenant-wide bank account their role does authorize.
    if (
      !callerRoles?.some((r) =>
        FINANCE_ADMIN_ROLES.includes(normalizeRole(r.role) ?? "")
      )
    ) {
      return new Response(JSON.stringify({ error: "Forbidden" }), {
        status: 403,
        headers: {
          ...corsHeaders(req.headers.get("origin")),
          "Content-Type": "application/json",
        },
      });
    }

    const body: SyncRequest = await req.json();
    const { accountId } = body;

    if (!accountId) {
      return new Response(
        JSON.stringify({ error: "Missing accountId" }),
        {
          status: 400,
          headers: {
            ...corsHeaders(req.headers.get("origin")),
            "Content-Type": "application/json",
          },
        },
      );
    }

    // Get account details
    const { data: account, error: accountError } = await supabase
      .from("bank_accounts")
      .select("*")
      .eq("id", accountId)
      .eq("tenant_id", tenantId)
      .single();

    if (accountError || !account) {
      return new Response(JSON.stringify({ error: "Bank account not found" }), {
        status: 404,
        headers: {
          ...corsHeaders(req.headers.get("origin")),
          "Content-Type": "application/json",
        },
      });
    }

    // Ownership is established above, but no provider sync contract is
    // implemented. Do not stamp a fake `success`/`simulated` state that later
    // reconciliation and reporting could mistake for provider-confirmed data.
    const unavailable = bankIntegrationUnavailable("sync");
    return new Response(
      JSON.stringify(unavailable.payload),
      {
        status: unavailable.status,
        headers: {
          ...corsHeaders(req.headers.get("origin")),
          "Content-Type": "application/json",
        },
      },
    );
  } catch (error) {
    console.error("Bank sync error:", error);
    return new Response(
      JSON.stringify({ error: "Sync failed" }),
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
