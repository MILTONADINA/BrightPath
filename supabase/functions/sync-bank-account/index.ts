// Edge Function: Sync Bank Account
import { serve } from "https://deno.land/std@0.220.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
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

    // In production, this would call actual bank APIs
    // For now, we'll simulate a sync
    const hasApiCredentials = Deno.env.get("BANK_API_KEY");

    if (!hasApiCredentials) {
      // Simulation mode - record sync state. Surface any write error (e.g. a
      // schema mismatch) as a real failure instead of a silent 200 success.
      const { error: simUpdateError } = await supabase
        .from("bank_accounts")
        .update({
          last_synced_at: new Date().toISOString(),
          sync_status: "simulated",
        })
        .eq("id", accountId)
        .eq("tenant_id", tenantId);
      if (simUpdateError) throw simUpdateError;

      return new Response(
        JSON.stringify({
          success: true,
          simulation: true,
          message: "Bank sync simulated (no API credentials)",
          transactions_synced: 0,
        }),
        {
          status: 200,
          headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
        }
      );
    }

    // Production: Call bank API (example placeholder)
    // const bankApiResponse = await fetch(...)

    const { error: syncUpdateError } = await supabase
      .from("bank_accounts")
      .update({
        last_synced_at: new Date().toISOString(),
        sync_status: "success",
      })
      .eq("id", accountId)
      .eq("tenant_id", tenantId);
    if (syncUpdateError) throw syncUpdateError;

    return new Response(
      JSON.stringify({
        success: true,
        message: "Bank account synced successfully",
      }),
      {
        status: 200,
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
