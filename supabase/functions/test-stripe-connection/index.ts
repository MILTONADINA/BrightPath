// Edge Function: Test Stripe Connection
import { serve } from "https://deno.land/std@0.220.0/http/server.ts";
import Stripe from "https://esm.sh/stripe@14.10.0?target=deno";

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

    const stripeSecretKey = Deno.env.get("STRIPE_SECRET_KEY");

    if (!stripeSecretKey) {
      return new Response(
        JSON.stringify({
          success: false,
          configured: false,
          message: "Stripe credentials not configured",
        }),
        {
          status: 200,
          headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
        }
      );
    }

    // Test by fetching account info
    const stripe = new Stripe(stripeSecretKey, {
      apiVersion: "2023-10-16",
      httpClient: Stripe.createFetchHttpClient(),
    });

    const account = await stripe.accounts.retrieve();

    return new Response(
      JSON.stringify({
        success: true,
        configured: true,
        message: "Stripe connection successful",
        account_name: account.business_profile?.name || account.email,
        country: account.country,
      }),
      {
        status: 200,
        headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
      }
    );
  } catch (error) {
    console.error("Stripe test error:", error);
    return new Response(
      JSON.stringify({
        success: false,
        configured: true,
        message: "Stripe connection failed",
        error: "Connection test failed",
      }),
      {
        status: 200,
        headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
      }
    );
  }
});
