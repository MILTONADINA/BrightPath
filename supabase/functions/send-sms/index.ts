import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

// Africa's Talking credentials
const AT_API_KEY = Deno.env.get("AFRICAS_TALKING_API_KEY");
const AT_USERNAME = Deno.env.get("AFRICAS_TALKING_USERNAME");
const AT_SENDER_ID = Deno.env.get("AFRICAS_TALKING_SENDER_ID") || "SchoolHub";

async function sendSMSViaAfricasTalking(to: string, message: string): Promise<any> {
  if (!AT_API_KEY || !AT_USERNAME) {
    throw new Error("Africa's Talking credentials not configured");
  }

  console.log(`Sending SMS to ${to} via Africa's Talking`);

  const response = await fetch("https://api.africastalking.com/version1/messaging", {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      "apiKey": AT_API_KEY,
      "Accept": "application/json",
    },
    body: new URLSearchParams({
      username: AT_USERNAME,
      to: to,
      message: message,
      from: AT_SENDER_ID,
    }),
  });

  const result = await response.json();
  console.log("Africa's Talking response:", result);
  return result;
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
    );

    const { recipientId, templateName, variables } = await req.json();

    // Fetch recipient profile
    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("phone, full_name, tenant_id")
      .eq("id", recipientId)
      .single();

    if (profileError || !profile || !profile.phone) {
      throw new Error("Recipient not found or missing phone number");
    }

    // Fetch template if provided
    let message = "";
    if (templateName) {
      const { data: template } = await supabase
        .from("notification_templates")
        .select("body")
        .eq("tenant_id", profile.tenant_id)
        .eq("name", templateName)
        .eq("channel", "sms")
        .single();

      if (template) {
        message = template.body;
        // Replace variables
        if (variables) {
          Object.keys(variables).forEach((key) => {
            message = message.replace(new RegExp(`{{${key}}}`, "g"), variables[key]);
          });
        }
      }
    } else if (variables?.message) {
      message = variables.message;
    }

    if (!message) {
      throw new Error("No message content provided");
    }

    // Send SMS
    const result = await sendSMSViaAfricasTalking(profile.phone, message);

    // Log notification
    const status = result.SMSMessageData?.Recipients?.[0]?.status === "Success" ? "sent" : "failed";
    
    await supabase.from("notifications").insert({
      tenant_id: profile.tenant_id,
      recipient_id: recipientId,
      channel: "sms",
      body: message,
      status,
      metadata: result,
    });

    console.log(`SMS sent to ${profile.phone}: ${status}`);

    return new Response(
      JSON.stringify({ success: status === "sent", result }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error("Error sending SMS:", error);
    const errorMessage = error instanceof Error ? error.message : "Unknown error";
    return new Response(
      JSON.stringify({ error: errorMessage }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
