// Edge Function: Initiate Card Payment (via Flutterwave or similar)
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

    const body: CardPaymentRequest = await req.json();
    const {
      amount,
      currency = "KES",
      invoice_id,
      email,
      name,
      redirect_url,
    } = body;

    if (!amount || !invoice_id || !email) {
      return new Response(
        JSON.stringify({
          error: "Missing required fields: amount, invoice_id, email",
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

    if (!flutterwaveSecretKey) {
      // Simulation mode
      const mockTxRef = `card_sim_${Date.now()}`;
      const mockPaymentLink = `https://checkout.flutterwave.com/simulated/${mockTxRef}`;

      await supabase.from("payments").insert({
        invoice_id,
        amount,
        payment_method: "card",
        transaction_reference: mockTxRef,
        status: "pending",
        metadata: { simulation: true, email },
      });

      return new Response(
        JSON.stringify({
          success: true,
          simulation: true,
          transaction_reference: mockTxRef,
          payment_link: mockPaymentLink,
          message: "Card payment simulated",
        }),
        {
          status: 200,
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

    await supabase.from("payments").insert({
      invoice_id,
      amount,
      payment_method: "card",
      transaction_reference: txRef,
      status: "pending",
      metadata: { email, flutterwave_link: data.data.link },
    });

    return new Response(
      JSON.stringify({
        success: true,
        transaction_reference: txRef,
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
        details: error.message,
      }),
      {
        status: 500,
        headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
      }
    );
  }
});
