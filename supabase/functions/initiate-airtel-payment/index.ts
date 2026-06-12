// Edge Function: Initiate Airtel Money Payment
import { serve } from "https://deno.land/std@0.220.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const ALLOWED_ORIGINS = [
  "https://bright-path-ten.vercel.app",
  "https://marketing-plum-sigma.vercel.app",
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

interface AirtelRequest {
  phone_number: string;
  amount: number;
  invoice_id: string;
  reference?: string;
}

serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders(req.headers.get("origin")) });
  }

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(
        JSON.stringify({ error: "Missing authorization header" }),
        {
          status: 401,
          headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
        }
      );
    }

    // --- Verify JWT token ---
    const supabaseUrlAuth = Deno.env.get("SUPABASE_URL")!;
    const supabaseKeyAuth = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabaseClient = createClient(supabaseUrlAuth, supabaseKeyAuth);

    const token = authHeader.replace('Bearer ', '');
    const { data: { user }, error: authError } = await supabaseClient.auth.getUser(token);
    if (authError || !user) {
      return new Response(
        JSON.stringify({ error: "Unauthorized" }),
        {
          status: 401,
          headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
        }
      );
    }

    // Get user's tenant_id from profile
    const { data: userProfile } = await supabaseClient
      .from('profiles')
      .select('tenant_id')
      .eq('id', user.id)
      .single();

    const userTenantId = userProfile?.tenant_id;

    const body: AirtelRequest = await req.json();
    // A client-supplied `amount` is deliberately ignored — derived below.
    const { phone_number, invoice_id, reference } = body;

    if (!phone_number || !invoice_id) {
      return new Response(
        JSON.stringify({ error: "Missing required fields" }),
        {
          status: 400,
          headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
        }
      );
    }

    // Derive the amount from the tenant-scoped invoice — never trust the
    // client-supplied amount (a tenant could otherwise mark a subscription
    // invoice paid for any smaller amount), and reject cross-tenant ids (404).
    const { data: invoice } = await supabaseClient
      .from("subscription_invoices")
      .select("total_amount")
      .eq("id", invoice_id)
      .eq("tenant_id", userTenantId ?? "")
      .maybeSingle();
    if (!invoice) {
      return new Response(JSON.stringify({ error: "Invoice not found" }), {
        status: 404,
        headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
      });
    }
    const amount = Number(invoice.total_amount);

    // --- 2-minute cooldown: prevent duplicate payment initiation ---
    const supabaseUrlCooldown = Deno.env.get("SUPABASE_URL")!;
    const supabaseKeyCooldown = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const cooldownClient = createClient(supabaseUrlCooldown, supabaseKeyCooldown);

    // NOTE: OWNER SUBSCRIPTION billing only — writes to `subscription_payments`,
    // never the student-fee `payments` table.
    const twoMinutesAgo = new Date(Date.now() - 2 * 60 * 1000).toISOString();
    const { data: recentPending } = await cooldownClient
      .from('subscription_payments')
      .select('id, created_at')
      .eq('invoice_id', invoice_id)
      .eq('status', 'pending')
      .gte('created_at', twoMinutesAgo)
      .limit(1)
      .maybeSingle();

    if (recentPending) {
      return new Response(
        JSON.stringify({
          error: "A payment for this invoice was initiated recently. Please wait 2 minutes before trying again.",
        }),
        {
          status: 429,
          headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
        }
      );
    }

    // Format phone number for Airtel (remove leading 0, add country code)
    const formattedPhone = formatAirtelPhone(phone_number);

    // Check credentials
    const clientId = Deno.env.get("AIRTEL_CLIENT_ID");
    const clientSecret = Deno.env.get("AIRTEL_CLIENT_SECRET");
    const environment = Deno.env.get("AIRTEL_ENVIRONMENT") || "sandbox";

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    if (!clientId || !clientSecret) {
      // Fail-closed when the provider is not configured. Never fabricate a
      // success or insert a fabricated payment row.
      console.error("[initiate-airtel-payment] Airtel credentials not configured — failing closed");
      return new Response(
        JSON.stringify({
          error: "Airtel Money payment provider is not configured.",
          code: "PROVIDER_NOT_CONFIGURED",
        }),
        {
          status: 503,
          headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
        }
      );
    }

    // Production: Get access token
    const baseUrl =
      environment === "production"
        ? "https://openapi.airtel.africa"
        : "https://openapiuat.airtel.africa";

    const tokenResponse = await fetch(`${baseUrl}/auth/oauth2/token`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        client_id: clientId,
        client_secret: clientSecret,
        grant_type: "client_credentials",
      }),
    });

    if (!tokenResponse.ok) {
      throw new Error("Failed to get Airtel access token");
    }

    const { access_token } = await tokenResponse.json();

    // Initiate collection request
    const transactionId = `TXN${Date.now()}`;
    const collectionResponse = await fetch(`${baseUrl}/merchant/v1/payments/`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${access_token}`,
        "Content-Type": "application/json",
        "X-Country": "KE",
        "X-Currency": "KES",
      },
      body: JSON.stringify({
        reference: reference || `INV-${invoice_id.substring(0, 8)}`,
        subscriber: {
          country: "KE",
          currency: "KES",
          msisdn: formattedPhone,
        },
        transaction: {
          amount: Math.round(amount),
          country: "KE",
          currency: "KES",
          id: transactionId,
        },
      }),
    });

    const collectionData = await collectionResponse.json();

    if (collectionData.status?.code !== "200") {
      throw new Error(
        collectionData.status?.message || "Collection request failed"
      );
    }

    await supabase.from("subscription_payments").insert({
      invoice_id,
      amount,
      currency: "KES",
      payment_method: "airtel_money",
      payment_reference: transactionId,
      status: "pending",
      tenant_id: userTenantId,
    });

    return new Response(
      JSON.stringify({
        success: true,
        transaction_id: transactionId,
        message: "Payment request sent to phone",
      }),
      {
        status: 200,
        headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
      }
    );
  } catch (error) {
    console.error("Airtel payment error:", error);
    return new Response(
      JSON.stringify({
        error: "Payment initiation failed",
      }),
      {
        status: 500,
        headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
      }
    );
  }
});

function formatAirtelPhone(phone: string): string {
  let cleaned = phone.replace(/\D/g, "");
  if (cleaned.startsWith("0")) {
    cleaned = cleaned.substring(1);
  } else if (cleaned.startsWith("254")) {
    cleaned = cleaned.substring(3);
  }
  return cleaned;
}
