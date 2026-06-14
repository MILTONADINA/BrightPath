/**
 * Send WhatsApp Message Edge Function
 *
 * STATUS: STUB — Not connected to WhatsApp Business API in production.
 *
 * TO ACTIVATE (estimated 2-4 weeks — WhatsApp Business approval):
 * 1. Register at business.whatsapp.com
 * 2. Create WhatsApp Business app in Meta Developer Portal
 * 3. Get permanent access token + phone number ID
 * 4. Add to Supabase Edge Function secrets:
 *    WHATSAPP_TOKEN=<permanent-token>
 *    WHATSAPP_PHONE_NUMBER_ID=<phone-id>
 * 5. Test with WhatsApp test number first
 *
 * API Reference: https://developers.facebook.com/docs/whatsapp/cloud-api/guides/send-messages
 * Tracked in: docs/STACK_GAPS.md (L3)
 */

import { serve } from "https://deno.land/std@0.220.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.3";

import { corsHeaders } from "../_shared/cors.ts";
import { buildWhatsAppLogRow } from "./delivery-log.ts";

interface SendWhatsAppRequest {
  tenant_id: string;
  to: string | string[];
  message: string;
  notification_id?: string;
  media_url?: string;
  template_name?: string;
  template_params?: Record<string, string>;
}

interface WhatsAppResponse {
  success: boolean;
  message_ids?: string[];
  error?: string;
}

serve(async (req) => {
  // Handle CORS preflight
  if (req.method === "OPTIONS") {
    return new Response(null, {
      headers: corsHeaders(req.headers.get("origin")),
    });
  }

  try {
    // Verify authorization
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(
        JSON.stringify({ success: false, error: "Authorization required" }),
        {
          status: 401,
          headers: {
            ...corsHeaders(req.headers.get("origin")),
            "Content-Type": "application/json",
          },
        },
      );
    }

    // Initialize Supabase client
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // Verify user
    const token = authHeader.replace("Bearer ", "");
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser(token);
    if (authError || !user) {
      return new Response(
        JSON.stringify({ success: false, error: "Invalid token" }),
        {
          status: 401,
          headers: {
            ...corsHeaders(req.headers.get("origin")),
            "Content-Type": "application/json",
          },
        },
      );
    }

    // Parse request body
    const body: SendWhatsAppRequest = await req.json();
    const {
      tenant_id,
      to,
      message,
      notification_id,
      media_url,
      template_name,
      template_params,
    } = body;

    if (!tenant_id || !to || (!message && !template_name)) {
      return new Response(
        JSON.stringify({
          success: false,
          error:
            "Missing required fields: tenant_id, to, and message or template_name",
        }),
        {
          status: 400,
          headers: {
            ...corsHeaders(req.headers.get("origin")),
            "Content-Type": "application/json",
          },
        },
      );
    }

    // Get WhatsApp configuration for tenant
    const { data: tenant, error: tenantError } = await supabase
      .from("tenants")
      .select("settings, name")
      .eq("id", tenant_id)
      .single();

    if (tenantError || !tenant) {
      return new Response(
        JSON.stringify({ success: false, error: "Tenant not found" }),
        {
          status: 404,
          headers: {
            ...corsHeaders(req.headers.get("origin")),
            "Content-Type": "application/json",
          },
        },
      );
    }

    const whatsappConfig = tenant.settings?.whatsapp || {};
    const apiKey = whatsappConfig.api_key || Deno.env.get("WHATSAPP_API_KEY");
    const phoneNumberId = whatsappConfig.phone_number_id ||
      Deno.env.get("WHATSAPP_PHONE_NUMBER_ID");
    const apiVersion = "v18.0";

    if (!apiKey || !phoneNumberId) {
      console.warn("WhatsApp not configured, using simulation mode");
    }

    // Normalize recipients to array
    const recipients = Array.isArray(to) ? to : [to];
    const messageIds: string[] = [];
    const errors: string[] = [];

    for (const recipient of recipients) {
      // Format phone number (ensure it starts with country code)
      const formattedPhone = formatPhoneNumber(recipient);

      // Generate external message ID for tracking
      const externalMessageId = `wa_${tenant_id}_${Date.now()}_${
        Math.random()
          .toString(36)
          .substring(7)
      }`;
      messageIds.push(externalMessageId);

      // Create delivery-tracking record in `communication_logs` (the table
      // built for provider/recipient_contact/provider_message_id/status), NOT
      // `notifications` (whose NOT-NULL columns are recipient_id/subject/body
      // and which has no external_message_id/delivery_status/recipient_contact
      // column). R32-06.
      const { data: deliveryLog, error: logError } = await supabase
        .from("communication_logs")
        .insert(
          buildWhatsAppLogRow(
            tenant_id,
            user.id,
            formattedPhone,
            message || `Template: ${template_name}`,
            externalMessageId,
          ),
        )
        .select("id")
        .single();

      if (logError) {
        console.error("Failed to create delivery-tracking record:", logError);
      }

      // Send via WhatsApp Business API
      if (apiKey && phoneNumberId) {
        try {
          const whatsappPayload = template_name
            ? buildTemplatePayload(
              formattedPhone,
              template_name,
              template_params,
            )
            : buildTextPayload(formattedPhone, message);

          const response = await fetch(
            `https://graph.facebook.com/${apiVersion}/${phoneNumberId}/messages`,
            {
              method: "POST",
              headers: {
                Authorization: `Bearer ${apiKey}`,
                "Content-Type": "application/json",
              },
              body: JSON.stringify(whatsappPayload),
            },
          );

          const result = await response.json();

          if (response.ok && result.messages?.[0]?.id) {
            // Update with actual WhatsApp message ID
            await supabase
              .from("communication_logs")
              .update({
                provider_message_id: result.messages[0].id,
                status: "sent",
                sent_at: new Date().toISOString(),
              })
              .eq("id", deliveryLog?.id);
          } else {
            // Mark as failed
            await supabase
              .from("communication_logs")
              .update({
                status: "failed",
                error_message: result.error?.message || "Unknown error",
              })
              .eq("id", deliveryLog?.id);

            errors.push(
              `Failed to send to ${recipient}: ${
                result.error?.message || "Unknown error"
              }`,
            );
          }
        } catch (apiError) {
          const apiErrorMessage = apiError instanceof Error
            ? apiError.message
            : String(apiError);
          console.error("WhatsApp API error:", apiError);
          errors.push(`Failed to send to ${recipient}: ${apiErrorMessage}`);

          await supabase
            .from("communication_logs")
            .update({
              status: "failed",
              error_message: apiErrorMessage,
            })
            .eq("id", deliveryLog?.id);
        }
      } else {
        // Simulation mode - mark as sent
        console.warn(`[SIMULATION] WhatsApp to ${formattedPhone}: ${message}`);

        await supabase
          .from("communication_logs")
          .update({ status: "sent", sent_at: new Date().toISOString() })
          .eq("id", deliveryLog?.id);
      }
    }

    // Track usage
    await supabase.rpc("increment_usage", {
      p_tenant_id: tenant_id,
      p_key: "whatsapp_messages",
      p_amount: recipients.length,
    });

    const response: WhatsAppResponse = {
      success: errors.length === 0,
      message_ids: messageIds,
      error: errors.length > 0 ? errors.join("; ") : undefined,
    };

    return new Response(JSON.stringify(response), {
      status: errors.length === 0 ? 200 : 207,
      headers: {
        ...corsHeaders(req.headers.get("origin")),
        "Content-Type": "application/json",
      },
    });
  } catch (error) {
    console.error("Error in send-whatsapp function:", error);
    return new Response(
      JSON.stringify({
        success: false,
        error: "Failed to send WhatsApp message",
      }),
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

/**
 * Format phone number for WhatsApp API
 */
function formatPhoneNumber(phone: string): string {
  // Remove all non-numeric characters
  let cleaned = phone.replace(/\D/g, "");

  // Add country code if missing (default to Kenya +254)
  if (cleaned.startsWith("0")) {
    cleaned = "254" + cleaned.substring(1);
  } else if (
    !cleaned.startsWith("254") &&
    !cleaned.startsWith("1") &&
    cleaned.length < 12
  ) {
    // Assume Kenya if no country code
    cleaned = "254" + cleaned;
  }

  return cleaned;
}

/**
 * Build WhatsApp text message payload
 */
function buildTextPayload(to: string, text: string) {
  return {
    messaging_product: "whatsapp",
    recipient_type: "individual",
    to,
    type: "text",
    text: {
      preview_url: false,
      body: text,
    },
  };
}

/**
 * Build WhatsApp template message payload
 */
function buildTemplatePayload(
  to: string,
  templateName: string,
  params?: Record<string, string>,
) {
  const components = params
    ? [
      {
        type: "body",
        parameters: Object.values(params).map((value) => ({
          type: "text",
          text: value,
        })),
      },
    ]
    : [];

  return {
    messaging_product: "whatsapp",
    recipient_type: "individual",
    to,
    type: "template",
    template: {
      name: templateName,
      language: { code: "en" },
      components,
    },
  };
}
