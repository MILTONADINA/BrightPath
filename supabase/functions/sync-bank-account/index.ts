// Edge Function: Sync Bank Account
import { serve } from "https://deno.land/std@0.220.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { bankIntegrationUnavailable } from "../_shared/bank-integration.ts";
import { resolveCallerTenant } from "../_shared/supabase-client.ts";

import { corsHeaders } from "../_shared/cors.ts";

interface SyncRequest {
  accountId: string;
}

serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders(req.headers.get("origin")) });
  }

  try {
    // Derive the tenant from the authenticated JWT — never from the body
    // (a service-role read/write keyed by a body tenantId is a cross-tenant IDOR).
    const caller = await resolveCallerTenant(req);
    if ("error" in caller) {
      return new Response(JSON.stringify({ error: caller.error }), {
        status: caller.status,
        headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
      });
    }
    const tenantId = caller.tenantId;

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // FAIL CLOSED: bank-account integration is a finance operation. Roles live
    // in the canonical user_roles table (the profiles table has NO `role`
    // column), keyed by the JWT user.id and scoped to the resolved tenant.
    // 403 unless the caller holds a finance/admin role within this tenant.
    const { data: callerRoles } = await supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", caller.userId)
      .eq("tenant_id", tenantId);

    const FINANCE_ADMIN_ROLES = ["admin", "school_admin", "principal", "owner", "finance", "bursar"];
    if (!callerRoles?.some((r) => FINANCE_ADMIN_ROLES.includes(r.role))) {
      return new Response(JSON.stringify({ error: "Forbidden" }), {
        status: 403,
        headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
      });
    }

    const body: SyncRequest = await req.json();
    const { accountId } = body;

    if (!accountId) {
      return new Response(
        JSON.stringify({ error: "Missing accountId" }),
        {
          status: 400,
          headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
        }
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
        headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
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
        headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
      }
    );
  } catch (error) {
    console.error("Bank sync error:", error);
    return new Response(
      JSON.stringify({ error: "Sync failed" }),
      {
        status: 500,
        headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
      }
    );
  }
});
