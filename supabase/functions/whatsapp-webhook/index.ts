/**
 * WhatsApp Webhook Handler Edge Function
 *
 * Handles incoming webhooks from WhatsApp Business API for:
 * - Message delivery status updates
 * - Read receipts
 * - Error notifications
 *
 * Webhooks are server-to-server — no CORS headers are needed or sent.
 */

import { serve } from "https://deno.land/std@0.220.0/http/server.ts";
import {
  createClient,
  SupabaseClient,
} from "https://esm.sh/@supabase/supabase-js@2.39.3";

// Webhooks are server-to-server — no CORS headers are needed or sent.
const JSON_HEADERS = { "Content-Type": "application/json" };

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
  try {
    // Handle webhook verification (GET request from Meta)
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
          headers: { "Content-Type": "text/plain" },
        });
      }

      return new Response("Verification failed", {
        status: 403,
        headers: JSON_HEADERS,
      });
    }

    // Handle webhook events (POST request)
    if (req.method === "POST") {
      // --- X-Hub-Signature-256 verification ---
      const WHATSAPP_APP_SECRET = Deno.env.get("WHATSAPP_APP_SECRET");
      if (!WHATSAPP_APP_SECRET) {
        console.error("[WhatsApp Webhook] WHATSAPP_APP_SECRET not configured — rejecting request");
        return new Response(JSON.stringify({ error: "Webhook secret not configured" }), {
          status: 503,
          headers: JSON_HEADERS,
        });
      }

      const signature = req.headers.get("X-Hub-Signature-256");
      const body = await req.text();

      if (!signature) {
        return new Response("Missing signature", { status: 403, headers: JSON_HEADERS });
      }

      const key = await crypto.subtle.importKey(
        "raw",
        new TextEncoder().encode(WHATSAPP_APP_SECRET),
        { name: "HMAC", hash: "SHA-256" },
        false,
        ["sign"]
      );
      const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(body));
      const expectedSignature = "sha256=" + Array.from(new Uint8Array(sig)).map(b => b.toString(16).padStart(2, "0")).join("");

      if (signature !== expectedSignature) {
        console.warn("[WhatsApp Webhook] REJECTED — invalid X-Hub-Signature-256");
        return new Response("Invalid signature", { status: 403, headers: JSON_HEADERS });
      }

      const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
      const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
      const supabase = createClient(supabaseUrl, supabaseServiceKey);

      const payload: WebhookPayload = JSON.parse(body);

      // Verify this is from WhatsApp
      if (payload.object !== "whatsapp_business_account") {
        return new Response("Invalid payload", {
          status: 400,
          headers: JSON_HEADERS,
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
        headers: JSON_HEADERS,
      });
    }

    return new Response("Method not allowed", {
      status: 405,
      headers: JSON_HEADERS,
    });
  } catch (error) {
    console.error("Webhook error:", error);
    return new Response(JSON.stringify({ error: "Internal server error" }), {
      status: 500,
      headers: JSON_HEADERS,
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
    console.warn(`[WhatsApp Webhook] No tenant found for phone: ${phoneNumber}`);
    return null;
  }

  return data.id;
}
