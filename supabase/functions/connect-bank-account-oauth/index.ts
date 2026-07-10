// Edge Function: Connect Bank Account OAuth
import { serve } from "https://deno.land/std@0.220.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { resolveCallerTenant } from "../_shared/supabase-client.ts";
import { hasBankConnectPrivilege } from "./authz.ts";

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
    // operation. Resolve the caller's role(s) from the canonical `user_roles`
    // table (scoped to user + tenant) and 403 unless at least one is in the
    // finance/admin allowlist (matching the finance controllers' RolesGuard).
    // NOTE: the `profiles` table has NO `role` column — selecting it errors
    // 42703 with data=null, which previously denied EVERY caller and left the
    // "Connect Bank Account" feature permanently dead. Gate via the pure helper
    // so the runtime and its regression test share one fail-closed source.
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    const { data: callerRoles, error: rolesError } = await supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", caller.userId)
      .eq("tenant_id", tenantId);

    if (!hasBankConnectPrivilege(callerRoles, !!rolesError)) {
      return new Response(JSON.stringify({ error: "Forbidden" }), {
        status: 403,
        headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
      });
    }

    // The portal's OAuth tab sends `{ tenant_id, provider }` — never `bankName`.
    // Read `provider` (the only caller-supplied field) and validate that.
    const { provider } = await req.json();

    if (!provider) {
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
      // Create simulated bank account. Map to the REAL bank_accounts columns:
      // `account_name` (NOT NULL) — there is no `name`/`connection_status` column.
      const { data: account, error } = await supabase
        .from("bank_accounts")
        .insert({
          tenant_id: tenantId,
          account_name: `${provider} Account (Simulated)`,
          bank_name: provider,
          account_number: `****${Math.floor(1000 + Math.random() * 9000)}`,
          is_active: true,
        })
        .select()
        .single();

      if (error) throw error;

      // No real OAuth URL in simulation mode: omit `redirectUrl` so the portal
      // falls through to its "connection initiated" toast and invalidates the
      // bank-accounts query.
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

    // Production: a real Plaid Link flow would return a `redirectUrl` here for
    // the portal to open in the OAuth popup. Until that is wired, omit
    // `redirectUrl` (the portal never consumed `link_token`) so the caller
    // falls through to its "connection initiated" toast rather than silently
    // doing nothing.
    return new Response(
      JSON.stringify({
        success: true,
        provider,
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
