// Edge Function: Send SMS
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

interface SendSMSRequest {
  phone_number: string;
  message: string;
  tenant_id?: string;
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

    const body: SendSMSRequest = await req.json();
    const { phone_number, message, tenant_id } = body;

    if (!phone_number || !message) {
      return new Response(
        JSON.stringify({
          error: "Missing required fields: phone_number, message",
        }),
        {
          status: 400,
          headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
        }
      );
    }

    const africasTalkingApiKey = Deno.env.get("AFRICASTALKING_API_KEY");
    const africasTalkingUsername = Deno.env.get("AFRICASTALKING_USERNAME");
    const infobipApiKey = Deno.env.get("INFOBIP_API_KEY");
    const infobipBaseUrl = Deno.env.get("INFOBIP_BASE_URL");

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // Format phone number
    const formattedPhone = formatPhoneNumber(phone_number);

    // Log the SMS attempt
    const logSms = async (
      status: string,
      provider: string,
      messageId?: string
    ) => {
      if (tenant_id) {
        await supabase
          .from("sms_logs")
          .insert({
            tenant_id,
            phone_number: formattedPhone,
            message: message.substring(0, 500),
            status,
            provider,
            external_id: messageId,
          })
          .catch(() => {}); // Ignore logging errors
      }
    };

    if (!africasTalkingApiKey && !infobipApiKey) {
      // Simulation mode
      const mockId = `sms_sim_${Date.now()}`;
      await logSms("simulated", "simulation", mockId);

      console.warn("SIMULATED SMS:", { to: formattedPhone, message });
      return new Response(
        JSON.stringify({
          success: true,
          simulation: true,
          message_id: mockId,
          message: "SMS simulated (no API key configured)",
        }),
        {
          status: 200,
          headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
        }
      );
    }

    // Use Africa's Talking if available
    if (africasTalkingApiKey && africasTalkingUsername) {
      const response = await fetch(
        "https://api.africastalking.com/version1/messaging",
        {
          method: "POST",
          headers: {
            apiKey: africasTalkingApiKey,
            "Content-Type": "application/x-www-form-urlencoded",
            Accept: "application/json",
          },
          body: new URLSearchParams({
            username: africasTalkingUsername,
            to: formattedPhone,
            message,
          }),
        }
      );

      const data = await response.json();

      if (data.SMSMessageData?.Recipients?.[0]) {
        const recipient = data.SMSMessageData.Recipients[0];
        await logSms(
          recipient.status === "Success" ? "sent" : "failed",
          "africastalking",
          recipient.messageId
        );

        return new Response(
          JSON.stringify({
            success: recipient.status === "Success",
            message_id: recipient.messageId,
            cost: recipient.cost,
          }),
          {
            status: 200,
            headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
          }
        );
      }
    }

    // Use Infobip as fallback
    if (infobipApiKey && infobipBaseUrl) {
      const response = await fetch(`${infobipBaseUrl}/sms/2/text/advanced`, {
        method: "POST",
        headers: {
          Authorization: `App ${infobipApiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          messages: [
            {
              destinations: [{ to: formattedPhone }],
              text: message,
            },
          ],
        }),
      });

      const data = await response.json();
      const messageId = data.messages?.[0]?.messageId;
      await logSms(response.ok ? "sent" : "failed", "infobip", messageId);

      return new Response(
        JSON.stringify({
          success: response.ok,
          message_id: messageId,
        }),
        {
          status: 200,
          headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
        }
      );
    }

    throw new Error("No SMS provider configured");
  } catch (error) {
    console.error("Send SMS error:", error);
    return new Response(
      JSON.stringify({ error: "Failed to send SMS", details: error.message }),
      {
        status: 500,
        headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
      }
    );
  }
});

function formatPhoneNumber(phone: string): string {
  let cleaned = phone.replace(/\D/g, "");
  if (cleaned.startsWith("0")) {
    cleaned = "+254" + cleaned.substring(1);
  } else if (!cleaned.startsWith("+")) {
    cleaned = "+" + cleaned;
  }
  return cleaned;
}
