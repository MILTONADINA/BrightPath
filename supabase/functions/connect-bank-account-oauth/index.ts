// Edge Function: Connect Bank Account OAuth
import { serve } from "https://deno.land/std@0.220.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { resolveCallerTenant } from "../_shared/supabase-client.ts";

import { corsHeaders } from "../_shared/cors.ts";

serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders(req.headers.get("origin")) });
  }

  try {
    // Derive the tenant from the authenticated JWT — never from the body
    // (a service-role write keyed by a body tenantId is a cross-tenant IDOR).
    const caller = await resolveCallerTenant(req);
    if ("error" in caller) {
      return new Response(JSON.stringify({ error: caller.error }), {
        status: caller.status,
        headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
      });
    }
    const tenantId = caller.tenantId;

    // FAIL CLOSED: connecting/creating a tenant bank account is a finance
    // operation. Fetch the caller's role via the service client and 403 unless it
    // is in the finance/admin allowlist (matching the finance controllers).
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    const { data: callerProfile } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", caller.userId)
      .maybeSingle();

    const FINANCE_ADMIN_ROLES = ["admin", "school_admin", "principal", "owner", "finance", "bursar"];
    if (!callerProfile || !FINANCE_ADMIN_ROLES.includes(callerProfile.role)) {
      return new Response(JSON.stringify({ error: "Forbidden" }), {
        status: 403,
        headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
      });
    }

    const { bankName } = await req.json();

    if (!bankName) {
      return new Response(
        JSON.stringify({ error: "Missing required fields" }),
        {
          status: 400,
          headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
        }
      );
    }

    // Check for bank OAuth credentials
    const plaidClientId = Deno.env.get("PLAID_CLIENT_ID");
    const plaidSecret = Deno.env.get("PLAID_SECRET");

    if (!plaidClientId) {
      // Simulation mode (reuse the service client created for the role gate)
      // Create simulated bank account
      const { data: account, error } = await supabase
        .from("bank_accounts")
        .insert({
          tenant_id: tenantId,
          name: `${bankName} Account (Simulated)`,
          bank_name: bankName,
          account_number: `****${Math.floor(1000 + Math.random() * 9000)}`,
          is_active: true,
          connection_status: "simulated",
        })
        .select()
        .single();

      if (error) throw error;

      return new Response(
        JSON.stringify({
          success: true,
          simulation: true,
          account,
          message: "Bank connection simulated (no OAuth credentials)",
        }),
        {
          status: 200,
          headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
        }
      );
    }

    // Production: Would generate Plaid Link token
    return new Response(
      JSON.stringify({
        success: true,
        link_token: "plaid-link-token-would-go-here",
      }),
      {
        status: 200,
        headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
      }
    );
  } catch (error) {
    console.error("Bank OAuth error:", error);
    return new Response(
      JSON.stringify({ error: "Connection failed" }),
      {
        status: 500,
        headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
      }
    );
  }
});
