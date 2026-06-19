import { serve } from "https://deno.land/std@0.220.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

import { corsHeaders } from "../_shared/cors.ts";

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders(req.headers.get("origin")) });
  }

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(
        JSON.stringify({ success: false, error: "Authorization required" }),
        {
          status: 401,
          headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
        }
      );
    }

    const { data } = await req.json();
    const { phone, message, tenant_id, invitation_id } = data;

    if (!phone || !message || !tenant_id) {
      return new Response(
        JSON.stringify({
          success: false,
          error: "Missing required fields: phone, message, tenant_id",
        }),
        {
          status: 400,
          headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
        }
      );
    }

    // Initialize Supabase client
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // Call the real send-whatsapp function
    const { data: whatsappResult, error: whatsappError } =
      await supabase.functions.invoke("send-whatsapp", {
        body: {
          tenant_id: tenant_id,
          to: phone,
          message: message,
        },
        headers: {
          Authorization: authHeader,
        },
      });

    if (whatsappError) {
      throw whatsappError;
    }

    // Update invitation record if provided
    if (invitation_id && whatsappResult?.success) {
      await supabase
        .from("user_invitations")
        .update({
          whatsapp_sent: true,
          whatsapp_sent_at: new Date().toISOString(),
          whatsapp_message_id: whatsappResult.message_ids?.[0],
        })
        .eq("id", invitation_id)
        .catch((err) => {
          console.error("Failed to update invitation record:", err);
        });
    }

    return new Response(
      JSON.stringify({
        success: whatsappResult?.success || false,
        message: whatsappResult?.simulation
          ? "WhatsApp invitation simulated (no API key configured)"
          : "WhatsApp invitation sent",
        data: {
          phone: phone,
          sent: whatsappResult?.success || false,
          message_ids: whatsappResult?.message_ids,
          simulation: whatsappResult?.simulation || false,
        },
      }),
      {
        status: whatsappResult?.success ? 200 : 500,
        headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
      }
    );
  } catch (error) {
    console.error("Send invitation WhatsApp error:", error);
    return new Response(
      JSON.stringify({
        success: false,
        error: "Failed to send WhatsApp invitation",
      }),
      {
        status: 500,
        headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
      }
    );
  }
});
