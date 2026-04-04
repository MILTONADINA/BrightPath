// Edge Function: Test SMS Connection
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
      return new Response(JSON.stringify({ error: "Missing authorization" }), {
        status: 401,
        headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
      });
    }

    const africasTalkingKey = Deno.env.get("AFRICASTALKING_API_KEY");
    const infobipKey = Deno.env.get("INFOBIP_API_KEY");

    if (!africasTalkingKey && !infobipKey) {
      return new Response(
        JSON.stringify({
          success: false,
          configured: false,
          message: "No SMS provider configured",
        }),
        {
          status: 200,
          headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
        }
      );
    }

    // Test Africa's Talking
    if (africasTalkingKey) {
      const username = Deno.env.get("AFRICASTALKING_USERNAME") || "sandbox";
      try {
        const response = await fetch(
          `https://api.africastalking.com/version1/user?username=${username}`,
          {
            headers: { apiKey: africasTalkingKey, Accept: "application/json" },
          }
        );
        if (response.ok) {
          return new Response(
            JSON.stringify({
              success: true,
              configured: true,
              provider: "africas_talking",
              message: "SMS connection successful",
            }),
            {
              status: 200,
              headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
            }
          );
        }
      } catch (e) {
        /* ignore connection test failure */
      }
    }

    return new Response(
      JSON.stringify({
        success: false,
        configured: true,
        message: "SMS connection test failed",
      }),
      {
        status: 200,
        headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
      }
    );
  } catch (error) {
    console.error("SMS test error:", error);
    return new Response(
      JSON.stringify({ success: false, error: "Connection test failed" }),
      {
        status: 500,
        headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
      }
    );
  }
});
