// Edge Function: Test SMS Connection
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

    // Probing the providers uses the PLATFORM env credentials — gate that
    // behind platform_admin. A non-admin caller must not silently trigger an
    // outbound probe with the platform's keys.
    if (!(await isPlatformAdmin(serviceClient(), auth.userId))) {
      return new Response(JSON.stringify({ error: "Forbidden" }), {
        status: 403,
        headers: {
          ...corsHeaders(req.headers.get("origin")),
          "Content-Type": "application/json",
        },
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
          headers: {
            ...corsHeaders(req.headers.get("origin")),
            "Content-Type": "application/json",
          },
        },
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
          },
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
    }

    return new Response(
      JSON.stringify({
        success: false,
        configured: true,
        message: "SMS connection test failed",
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
    console.error("SMS test error:", error);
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
