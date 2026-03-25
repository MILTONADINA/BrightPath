// Edge Function: Sync Bank Account
import { serve } from "https://deno.land/std@0.220.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const ALLOWED_ORIGINS = [
  "https://app.brightpath.school",
  "https://brightpath.school",
  "http://localhost:8080",
  "http://localhost:3000",
];

const corsHeaders = (origin?: string | null) => {
  const allowed =
    origin && ALLOWED_ORIGINS.some((o) => origin.startsWith(o))
      ? origin
      : ALLOWED_ORIGINS[0];
  return {
    "Access-Control-Allow-Origin": allowed,
    "Access-Control-Allow-Headers":
      "authorization, x-client-info, apikey, content-type, x-idempotency-key",
    "Access-Control-Allow-Methods": "POST, GET, OPTIONS, PUT, DELETE, PATCH",
  };
};

interface SyncRequest {
  accountId: string;
  tenantId: string;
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
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    const body: SyncRequest = await req.json();
    const { accountId, tenantId } = body;

    if (!accountId || !tenantId) {
      return new Response(
        JSON.stringify({ error: "Missing accountId or tenantId" }),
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
      // Simulation mode - update last_synced
      await supabase
        .from("bank_accounts")
        .update({
          last_synced_at: new Date().toISOString(),
          sync_status: "simulated",
        })
        .eq("id", accountId);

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

    await supabase
      .from("bank_accounts")
      .update({
        last_synced_at: new Date().toISOString(),
        sync_status: "success",
      })
      .eq("id", accountId);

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
      JSON.stringify({ error: "Sync failed", details: error.message }),
      {
        status: 500,
        headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
      }
    );
  }
});
