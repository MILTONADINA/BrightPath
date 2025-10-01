import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

/**
 * WhatsApp Integration Structure
 * 
 * To enable WhatsApp messaging:
 * 1. Sign up for Meta WhatsApp Business API: https://business.whatsapp.com/
 * 2. Get your credentials:
 *    - WHATSAPP_PHONE_NUMBER_ID
 *    - WHATSAPP_ACCESS_TOKEN
 *    - WHATSAPP_BUSINESS_ACCOUNT_ID (optional)
 * 3. Add these as Lovable Cloud secrets
 * 4. This function will automatically use them
 * 
 * For testing without credentials, messages are logged but not sent.
 */

const WHATSAPP_ACCESS_TOKEN = Deno.env.get("WHATSAPP_ACCESS_TOKEN");
const WHATSAPP_PHONE_NUMBER_ID = Deno.env.get("WHATSAPP_PHONE_NUMBER_ID");

async function sendWhatsAppMessage(to: string, message: string): Promise<any> {
  if (!WHATSAPP_ACCESS_TOKEN || !WHATSAPP_PHONE_NUMBER_ID) {
    console.log("WhatsApp credentials not configured. Message would be sent to:", to);
    console.log("Message:", message);
    return { status: "simulated", message: "WhatsApp not configured" };
  }

  const response = await fetch(
    `https://graph.facebook.com/v18.0/${WHATSAPP_PHONE_NUMBER_ID}/messages`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${WHATSAPP_ACCESS_TOKEN}`,
      },
      body: JSON.stringify({
        messaging_product: "whatsapp",
        to: to,
        type: "text",
        text: {
          body: message,
        },
      }),
    }
  );

  if (!response.ok) {
    const error = await response.text();
    throw new Error(`WhatsApp API error: ${error}`);
  }

  return await response.json();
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
        .eq("channel", "whatsapp")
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

    // Format phone number (remove + and spaces)
    const formattedPhone = profile.phone.replace(/\+/g, "").replace(/\s/g, "");

    // Send WhatsApp message
    const result = await sendWhatsAppMessage(formattedPhone, message);

    // Log notification
    const status = result.status === "simulated" ? "pending" : (result.messages ? "sent" : "failed");
    
    await supabase.from("notifications").insert({
      tenant_id: profile.tenant_id,
      recipient_id: recipientId,
      channel: "whatsapp",
      body: message,
      status,
      sent_at: result.status === "simulated" ? null : new Date().toISOString(),
      error: result.error?.message,
      metadata: result,
    });

    console.log(`WhatsApp to ${profile.phone}: ${status}`);

    return new Response(
      JSON.stringify({ 
        success: status === "sent" || status === "pending", 
        message: result.status === "simulated" 
          ? "WhatsApp not configured - message logged"
          : "Message sent successfully",
        result 
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error("Error sending WhatsApp:", error);
    const errorMessage = error instanceof Error ? error.message : "Unknown error";
    return new Response(
      JSON.stringify({ error: errorMessage }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
