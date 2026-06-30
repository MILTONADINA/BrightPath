// Edge Function: Test SMS Connection
import { serve } from "https://deno.land/std@0.220.0/http/server.ts";

import { corsHeaders } from "../_shared/cors.ts";
import {
  isPlatformAdmin,
  serviceClient,
  verifyUser,
} from "../_shared/test-connection-auth.ts";
import { probeSms } from "./probe.ts";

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

    // Probe every supported provider (Africa's Talking AND Infobip) so an
    // Infobip-only deployment is not falsely reported as a failure.
    const result = await probeSms({
      africasTalkingKey: Deno.env.get("AFRICASTALKING_API_KEY"),
      africasTalkingUsername: Deno.env.get("AFRICASTALKING_USERNAME"),
      infobipKey: Deno.env.get("INFOBIP_API_KEY"),
      infobipBaseUrl: Deno.env.get("INFOBIP_BASE_URL"),
    });

    return new Response(JSON.stringify(result), {
      status: 200,
      headers: {
        ...corsHeaders(req.headers.get("origin")),
        "Content-Type": "application/json",
      },
    });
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
