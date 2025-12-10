/**
 * WhatsApp Webhook Handler Edge Function
 *
 * Handles incoming webhooks from WhatsApp Business API for:
 * - Message delivery status updates
 * - Read receipts
 * - Error notifications
 */

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import {
  createClient,
  SupabaseClient,
} from "https://esm.sh/@supabase/supabase-js@2.39.3";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

interface WhatsAppWebhookEntry {
  id: string;
  changes: Array<{
    value: {
      messaging_product: string;
      metadata: {
        display_phone_number: string;
        phone_number_id: string;
      };
      statuses?: Array<{
        id: string;
        status: "sent" | "delivered" | "read" | "failed";
        timestamp: string;
        recipient_id: string;
        errors?: Array<{
          code: number;
          title: string;
          message: string;
        }>;
      }>;
      messages?: Array<{
        from: string;
        id: string;
        timestamp: string;
        text?: { body: string };
        type: string;
      }>;
    };
    field: string;
  }>;
}

interface WebhookPayload {
  object: string;
  entry: WhatsAppWebhookEntry[];
}

serve(async (req) => {
  // Handle CORS preflight
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    // Handle webhook verification (GET request)
    if (req.method === "GET") {
      const url = new URL(req.url);
      const mode = url.searchParams.get("hub.mode");
      const token = url.searchParams.get("hub.verify_token");
      const challenge = url.searchParams.get("hub.challenge");

      const verifyToken =
        Deno.env.get("WHATSAPP_VERIFY_TOKEN") || "brightpath_verify_token";

      if (mode === "subscribe" && token === verifyToken) {
        console.warn("Webhook verified");
        return new Response(challenge, {
          status: 200,
          headers: { ...corsHeaders, "Content-Type": "text/plain" },
        });
      }

      return new Response("Verification failed", {
        status: 403,
        headers: corsHeaders,
      });
    }

    // Handle webhook events (POST request)
    if (req.method === "POST") {
      const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
      const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
      const supabase = createClient(supabaseUrl, supabaseServiceKey);

      const payload: WebhookPayload = await req.json();

      // Verify this is from WhatsApp
      if (payload.object !== "whatsapp_business_account") {
        return new Response("Invalid payload", {
          status: 400,
          headers: corsHeaders,
        });
      }

      // Process each entry
      for (const entry of payload.entry) {
        for (const change of entry.changes) {
          if (change.field !== "messages") continue;

          const value = change.value;

          // Process status updates
          if (value.statuses) {
            for (const status of value.statuses) {
              console.warn(`Status update: ${status.id} -> ${status.status}`);

              const errorMessage = status.errors?.[0]?.message || null;

              // Update delivery status using the RPC function
              const { error } = await supabase.rpc(
                "update_whatsapp_delivery_status",
                {
                  p_external_message_id: status.id,
                  p_status: status.status,
                  p_error_message: errorMessage,
                }
              );

              if (error) {
                console.error("Failed to update status:", error);
              }
            }
          }

          // Process incoming messages (for two-way communication)
          if (value.messages) {
            for (const message of value.messages) {
              console.warn(
                `Incoming message from ${message.from}: ${
                  message.text?.body || message.type
                }`
              );

              // Store incoming message for admin review
              // This could trigger notifications to school admins
              const { error } = await supabase.from("notifications").insert({
                tenant_id: await findTenantByPhone(
                  supabase,
                  value.metadata.display_phone_number
                ),
                title: "Incoming WhatsApp Message",
                message: message.text?.body || `[${message.type} message]`,
                type: "whatsapp_incoming",
                channel: "whatsapp",
                external_message_id: message.id,
                recipient_contact: message.from,
                delivery_status: "delivered",
              });

              if (error) {
                console.error("Failed to store incoming message:", error);
              }
            }
          }
        }
      }

      return new Response(JSON.stringify({ success: true }), {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    return new Response("Method not allowed", {
      status: 405,
      headers: corsHeaders,
    });
  } catch (error) {
    console.error("Webhook error:", error);
    return new Response(JSON.stringify({ error: error.message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});

/**
 * Find tenant by WhatsApp phone number
 */
async function findTenantByPhone(
  supabase: SupabaseClient,
  phoneNumber: string
): Promise<string | null> {
  // Try to find tenant with this WhatsApp number configured
  const { data, error } = await supabase
    .from("tenants")
    .select("id")
    .contains("settings", { whatsapp: { phone_number: phoneNumber } })
    .single();

  if (error || !data) {
    // Return first active tenant as fallback (for demo/testing)
    const { data: fallback } = await supabase
      .from("tenants")
      .select("id")
      .eq("status", "active")
      .limit(1)
      .single();

    return fallback?.id || null;
  }

  return data.id;
}
