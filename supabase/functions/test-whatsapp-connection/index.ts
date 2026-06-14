// Edge Function: Test WhatsApp Connection
import { serve } from "https://deno.land/std@0.220.0/http/server.ts";

import { corsHeaders } from "../_shared/cors.ts";
import {
  isPlatformAdmin,
  serviceClient,
  verifyUser,
} from "../_shared/test-connection-auth.ts";

serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", {
      headers: corsHeaders(req.headers.get("origin")),
    });
  }

  try {
    // AuthN: verify a real user (reject the anon key / a header-only check).
    const auth = await verifyUser(req);
    if ("error" in auth) {
      return new Response(JSON.stringify({ error: auth.error }), {
        status: auth.status,
        headers: {
          ...corsHeaders(req.headers.get("origin")),
          "Content-Type": "application/json",
        },
      });
    }

    // Probing the WhatsApp Business API uses the PLATFORM env credentials —
    // gate that behind platform_admin. A non-admin caller must not silently
    // trigger an outbound probe with the platform's token.
    if (!(await isPlatformAdmin(serviceClient(), auth.userId))) {
      return new Response(JSON.stringify({ error: "Forbidden" }), {
        status: 403,
        headers: {
          ...corsHeaders(req.headers.get("origin")),
          "Content-Type": "application/json",
        },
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
          headers: {
            ...corsHeaders(req.headers.get("origin")),
            "Content-Type": "application/json",
          },
        },
      );
    }

    // Test WhatsApp Business API
    try {
      const response = await fetch(
        `https://graph.facebook.com/v17.0/${phoneNumberId}`,
        {
          headers: { Authorization: `Bearer ${whatsappToken}` },
        },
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
            headers: {
              ...corsHeaders(req.headers.get("origin")),
              "Content-Type": "application/json",
            },
          },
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
        headers: {
          ...corsHeaders(req.headers.get("origin")),
          "Content-Type": "application/json",
        },
      },
    );
  } catch (error) {
    console.error("WhatsApp test error:", error);
    return new Response(
      JSON.stringify({ success: false, error: "Connection test failed" }),
      {
        status: 500,
        headers: {
          ...corsHeaders(req.headers.get("origin")),
          "Content-Type": "application/json",
        },
      },
    );
  }
});
