import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.3";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface ConnectBankAccountOAuthRequest {
  tenant_id: string;
  provider: "plaid" | "yodlee" | "teller" | "other";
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
    const { tenant_id, provider }: ConnectBankAccountOAuthRequest = await req.json();

    if (!tenant_id || !provider) {
      return new Response(
        JSON.stringify({ error: "Missing tenant_id or provider" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // For now, return a placeholder response
    // In a full implementation, this would:
    // 1. Initialize OAuth flow with the provider (Plaid, Yodlee, etc.)
    // 2. Generate OAuth URL with proper scopes
    // 3. Store OAuth state for verification
    // 4. Return redirect URL to frontend

    // Example for Plaid (would require Plaid API credentials):
    // const plaidClient = new PlaidApi({
    //   clientId: Deno.env.get('PLAID_CLIENT_ID'),
    //   secret: Deno.env.get('PLAID_SECRET'),
    //   plaidVersion: '2020-09-14',
    // });
    // const linkTokenResponse = await plaidClient.linkTokenCreate({
    //   user: { client_user_id: tenantId },
    //   client_name: 'BrightPath',
    //   products: ['transactions'],
    //   country_codes: ['KE', 'US'],
    //   language: 'en',
    // });
    // return { redirectUrl: linkTokenResponse.data.link_token };

    // Placeholder response
    return new Response(
      JSON.stringify({
        success: true,
        message: "OAuth connection initiated",
        provider: provider,
        redirectUrl: null, // Would be set when OAuth provider is configured
        note: "OAuth provider credentials need to be configured. Please contact your administrator or use manual account entry.",
      }),
      {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  } catch (error) {
    console.error("Error initiating OAuth connection:", error);
    return new Response(
      JSON.stringify({
        error: error instanceof Error ? error.message : "Failed to initiate OAuth connection",
      }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  }
});

