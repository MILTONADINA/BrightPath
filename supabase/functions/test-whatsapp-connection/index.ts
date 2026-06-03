// Edge Function: Test WhatsApp Connection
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

    const whatsappToken = Deno.env.get("WHATSAPP_ACCESS_TOKEN");
    const phoneNumberId = Deno.env.get("WHATSAPP_PHONE_NUMBER_ID");

    if (!whatsappToken || !phoneNumberId) {
      return new Response(
        JSON.stringify({
          success: false,
          configured: false,
          message: "WhatsApp credentials not configured",
        }),
        {
          status: 200,
          headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
        }
      );
    }

    // Test WhatsApp Business API
    try {
      const response = await fetch(
        `https://graph.facebook.com/v17.0/${phoneNumberId}`,
        {
          headers: { Authorization: `Bearer ${whatsappToken}` },
        }
      );

      if (response.ok) {
        return new Response(
          JSON.stringify({
            success: true,
            configured: true,
            message: "WhatsApp connection successful",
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

    return new Response(
      JSON.stringify({
        success: false,
        configured: true,
        message: "WhatsApp connection test failed",
      }),
      {
        status: 200,
        headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
      }
    );
  } catch (error) {
    console.error("WhatsApp test error:", error);
    return new Response(
      JSON.stringify({ success: false, error: "Connection test failed" }),
      {
        status: 500,
        headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
      }
    );
  }
});
