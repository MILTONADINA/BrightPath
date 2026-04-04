// Edge Function: Test M-Pesa Connection
import { serve } from "https://deno.land/std@0.220.0/http/server.ts";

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

    const body = await req.json().catch(() => ({}));
    
    // Prefer credentials from body (for testing new inputs), fall back to env (for status checks)
    const consumerKey = body.consumer_key || Deno.env.get("MPESA_CONSUMER_KEY");
    const consumerSecret = body.consumer_secret || Deno.env.get("MPESA_CONSUMER_SECRET");
    const envParam = body.environment || (body.is_sandbox ? "sandbox" : "production");
    const environment = envParam || Deno.env.get("MPESA_ENVIRONMENT") || "sandbox";

    if (!consumerKey || !consumerSecret) {
      return new Response(
        JSON.stringify({
          success: false,
          configured: false,
          message: "M-Pesa credentials not configured",
          environment: "simulation",
        }),
        {
          status: 200,
          headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
        }
      );
    }

    const baseUrl =
      environment === "production"
        ? "https://api.safaricom.co.ke"
        : "https://sandbox.safaricom.co.ke";

    // Test by getting access token
    const authString = btoa(`${consumerKey}:${consumerSecret}`);
    const response = await fetch(
      `${baseUrl}/oauth/v1/generate?grant_type=client_credentials`,
      {
        method: "GET",
        headers: {
          Authorization: `Basic ${authString}`,
        },
      }
    );

    if (response.ok) {
      const data = await response.json();
      return new Response(
        JSON.stringify({
          success: true,
          configured: true,
          environment,
          message: "M-Pesa connection successful",
          token_expires_in: data.expires_in,
        }),
        {
          status: 200,
          headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
        }
      );
    } else {
      const error = await response.text();
      return new Response(
        JSON.stringify({
          success: false,
          configured: true,
          environment,
          message: "M-Pesa connection failed",
          error,
        }),
        {
          status: 200,
          headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
        }
      );
    }
  } catch (error) {
    console.error("M-Pesa test error:", error);
    return new Response(
      JSON.stringify({
        success: false,
        message: "Connection test failed",
        error: "Connection test failed",
      }),
      {
        status: 500,
        headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
      }
    );
  }
});
