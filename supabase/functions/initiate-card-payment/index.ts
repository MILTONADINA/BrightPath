// Edge Function: Initiate Card Payment (via Flutterwave or similar)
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

interface CardPaymentRequest {
  amount: number;
  currency?: string;
  invoice_id: string;
  email: string;
  name?: string;
  redirect_url?: string;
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

    const body: CardPaymentRequest = await req.json();
    // A client-supplied `amount` is deliberately ignored — derived below.
    const { currency = "KES", invoice_id, email, name, redirect_url } = body;

    if (!invoice_id || !email) {
      return new Response(
        JSON.stringify({
          error: "Missing required fields: invoice_id, email",
        }),
        {
          status: 400,
          headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
        }
      );
    }

    const flutterwaveSecretKey = Deno.env.get("FLUTTERWAVE_SECRET_KEY");
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // Derive the amount from the tenant-scoped invoice — never trust the
    // client-supplied amount (a tenant could otherwise mark a subscription
    // invoice paid for any smaller amount), and reject cross-tenant ids (404).
    const { data: invoice } = await supabase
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

    if (!flutterwaveSecretKey) {
      // Fail-closed when the provider is not configured. Never fabricate a
      // success or insert a fabricated payment row.
      console.error("[initiate-card-payment] Flutterwave credentials not configured — failing closed");
      return new Response(
        JSON.stringify({
          error: "Card payment provider is not configured.",
          code: "PROVIDER_NOT_CONFIGURED",
        }),
        {
          status: 503,
          headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
        }
      );
    }

    // Production: Create Flutterwave payment
    const txRef = `FLW_${Date.now()}_${invoice_id.substring(0, 8)}`;

    const response = await fetch("https://api.flutterwave.com/v3/payments", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${flutterwaveSecretKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        tx_ref: txRef,
        amount,
        currency,
        redirect_url:
          redirect_url || `${Deno.env.get("FRONTEND_URL")}/payment/complete`,
        customer: {
          email,
          name: name || email.split("@")[0],
        },
        customizations: {
          title: "School Fee Payment",
          description: `Invoice ${invoice_id}`,
        },
        meta: {
          invoice_id,
        },
      }),
    });

    const data = await response.json();

    if (data.status !== "success") {
      throw new Error(data.message || "Payment initialization failed");
    }

    await supabase.from("subscription_payments").insert({
      invoice_id,
      amount,
      currency,
      payment_method: "card",
      payment_reference: txRef,
      status: "pending",
      tenant_id: userTenantId,
    });

    return new Response(
      JSON.stringify({
        success: true,
        payment_reference: txRef,
        payment_link: data.data.link,
      }),
      {
        status: 200,
        headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
      }
    );
  } catch (error) {
    console.error("Card payment error:", error);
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
