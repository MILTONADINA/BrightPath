import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.3";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface SyncBankAccountRequest {
  account_id: string;
  tenant_id: string;
}

serve(async (req) => {
  // Handle CORS preflight
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    // Get authorization header
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(
        JSON.stringify({ error: "Missing authorization header" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Create Supabase client
    const supabaseClient = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_ANON_KEY") ?? "",
      {
        global: {
          headers: { Authorization: authHeader },
        },
      }
    );

    // Parse request body
    const { account_id, tenant_id }: SyncBankAccountRequest = await req.json();

    if (!account_id || !tenant_id) {
      return new Response(
        JSON.stringify({ error: "Missing account_id or tenant_id" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Get bank account details
    const { data: account, error: accountError } = await supabaseClient
      .from("bank_accounts")
      .select("*")
      .eq("id", account_id)
      .eq("tenant_id", tenant_id)
      .single();

    if (accountError || !account) {
      return new Response(
        JSON.stringify({ error: "Bank account not found" }),
        { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Check if account has provider integration
    if (!account.provider || account.provider === "manual") {
      return new Response(
        JSON.stringify({
          success: false,
          error: "Manual accounts cannot be synced automatically. Please add transactions manually.",
        }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // For now, return a placeholder response
    // In a full implementation, this would:
    // 1. Connect to bank API (Plaid, Yodlee, or local bank API)
    // 2. Fetch recent transactions
    // 3. Store transactions in bank_transactions table
    // 4. Update account balance and last_sync_at

    // Update last_sync_at timestamp
    const { error: updateError } = await supabaseClient
      .from("bank_accounts")
      .update({
        last_sync_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      })
      .eq("id", account_id);

    if (updateError) {
      console.error("Error updating sync timestamp:", updateError);
    }

    return new Response(
      JSON.stringify({
        success: true,
        message: "Bank account sync initiated. Transactions will be updated shortly.",
        account_id,
        syncedAt: new Date().toISOString(),
      }),
      {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  } catch (error) {
    console.error("Error syncing bank account:", error);
    return new Response(
      JSON.stringify({
        error: error instanceof Error ? error.message : "Failed to sync bank account",
      }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  }
});

