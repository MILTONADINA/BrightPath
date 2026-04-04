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

    if (!phone || !message) {
      return new Response(
        JSON.stringify({
          success: false,
          error: "Missing required fields: phone, message",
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

    // Call the real send-sms function
    const { data: smsResult, error: smsError } = await supabase.functions.invoke(
      "send-sms",
      {
        body: {
          phone_number: phone,
          message: message,
          tenant_id: tenant_id,
        },
        headers: {
          Authorization: authHeader,
        },
      }
    );

    if (smsError) {
      throw smsError;
    }

    // Update invitation record if provided
    if (invitation_id && smsResult?.success) {
      await supabase
        .from("user_invitations")
        .update({
          sms_sent: true,
          sms_sent_at: new Date().toISOString(),
          sms_message_id: smsResult.message_id,
        })
        .eq("id", invitation_id)
        .catch((err) => {
          console.error("Failed to update invitation record:", err);
        });
    }

    return new Response(
      JSON.stringify({
        success: smsResult?.success || false,
        message: smsResult?.simulation
          ? "SMS invitation simulated (no API key configured)"
          : "SMS invitation sent",
        data: {
          phone: phone,
          sent: smsResult?.success || false,
          message_id: smsResult?.message_id,
          simulation: smsResult?.simulation || false,
        },
      }),
      {
        status: smsResult?.success ? 200 : 500,
        headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
      }
    );
  } catch (error) {
    console.error("Send invitation SMS error:", error);
    return new Response(
      JSON.stringify({
        success: false,
        error: "Failed to send SMS invitation",
      }),
      {
        status: 500,
        headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
      }
    );
  }
});
