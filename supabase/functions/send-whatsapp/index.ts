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

import { serve } from "../_shared/release-contained-serve.ts";
import { createClient } from "npm:@supabase/supabase-js@2.39.3";

import { corsHeaders } from "../_shared/cors.ts";
import { authorizeServiceSendCaller } from "../_shared/send-auth.ts";
import { filterOptedOutPhones } from "../_shared/consent-optout.ts";
import {
  buildDeliveryReplayIdentity,
  completeDeliveryReplay,
  DeliveryIdempotencyError,
  deliveryReplayResponse,
  requireDeliveryIdempotencyKey,
  reserveDeliveryReplay,
} from "../_shared/delivery-idempotency.ts";
import {
  PROVIDER_UNAVAILABLE_STATUS,
  unconfiguredDelivery,
} from "../_shared/unconfigured-delivery.ts";
import { buildWhatsAppLogRow } from "./delivery-log.ts";
import { buildWhatsAppMessagesUrl } from "./graph-url.ts";
import { deliveryLogWriteConfirmed } from "./delivery-write-result.ts";
import { persistAcceptedWhatsAppMapping } from "./provider-mapping.ts";
import { callingCodeFor, formatPhoneNumber } from "./phone-format.ts";
import {
  meterAcceptedWhatsAppSends,
  whatsAppSendAccepted,
} from "./usage-metering.ts";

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
  // True when no WhatsApp Business credentials are configured for the tenant, so
  // the message was logged/simulated rather than actually delivered. Consumers
  // (e.g. send-invitation-whatsapp) surface this to the caller. Mirrors
  // send-sms's `simulation: true`.
  simulation?: boolean;
}

serve(async (req) => {
  // Handle CORS preflight
  if (req.method === "OPTIONS") {
    return new Response(null, {
      headers: corsHeaders(req.headers.get("origin")),
    });
  }

  try {
    // SECURITY (R38-03): verify the caller's JWT (or service-role token) instead
    // of merely proving SOME user is logged in. A bare supabase.auth.getUser()
    // does not bind a tenant, so any authenticated user of any tenant/role could
    // POST {tenant_id:<victim>, to, message} and send WhatsApp using the VICTIM
    // tenant's paid api_key + consume their quota (toll-fraud / sender-spoof).
    // For user callers the tenant is derived from the authenticated identity —
    // never trusted from the body. Trusted service callers (cron) may still pass
    // the tenant they are processing on behalf of.
    const auth = await authorizeServiceSendCaller(req);
    if (auth.kind === "error") {
      return new Response(
        JSON.stringify({ success: false, error: auth.error }),
        {
          status: auth.status,
          headers: {
            ...corsHeaders(req.headers.get("origin")),
            "Content-Type": "application/json",
          },
        },
      );
    }
    // Initialize service-role Supabase client for config/usage/log queries.
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // Parse request body
    const body: SendWhatsAppRequest = await req.json();
    const {
      to,
      message,
      notification_id,
      media_url,
      template_name,
      template_params,
    } = body;

    // For user callers, bind the send to the caller's OWN tenant (ignore any
    // body-supplied tenant_id — a cross-tenant IDOR). Trusted service callers
    // (cron) may still pass the tenant they are processing on behalf of.
    const tenantId = body.tenant_id ?? "";
    const senderUserId = "service";

    if (!tenantId || !to || (!message && !template_name)) {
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
      .select("settings, name, country_code")
      .eq("id", tenantId)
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

    // Missing credentials are nondelivery. Returning 503 makes nested invokes
    // fail and prevents callers from stamping reminders/invitations as sent.
    const simulation = !(apiKey && phoneNumberId);
    if (simulation) {
      return new Response(
        JSON.stringify(unconfiguredDelivery("WhatsApp")),
        {
          status: PROVIDER_UNAVAILABLE_STATUS,
          headers: {
            ...corsHeaders(req.headers.get("origin")),
            "Content-Type": "application/json",
          },
        },
      );
    }

    // Normalize recipients to array
    const allRecipients = Array.isArray(to) ? to : [to];
    // Country code comes from the TENANT (tenants.country_code, ISO-2), never a
    // Kenya literal — a hardcoded +254 rewrote every non-Kenyan recipient into
    // a Kenyan MSISDN (misroute + PII leak + billed send). Unresolvable numbers
    // are skipped below rather than guessed.
    const defaultCallingCode = callingCodeFor(tenant.country_code);
    const formatPhone = (p: string) => formatPhoneNumber(p, defaultCallingCode);
    // Server-side consent enforcement (2026-07-23): drop recipients with an
    // EXPLICIT opt-out (revoked data_processing_consents row, no re-grant) —
    // absence of rows allows (legitimate-interest default for school comms).
    // Checks raw + formatted forms; the send continues for the remainder.
    const consent = await filterOptedOutPhones(
      supabase,
      tenantId,
      [
        ...new Set([
          ...allRecipients,
          ...allRecipients.map(formatPhone).filter((p): p is string => !!p),
        ]),
      ],
      "whatsapp",
      defaultCallingCode,
    );
    if (!consent.ok) {
      return new Response(
        JSON.stringify({
          success: false,
          error: "Unable to verify recipient consent",
        }),
        {
          status: 503,
          headers: {
            ...corsHeaders(req.headers.get("origin")),
            "Content-Type": "application/json",
          },
        },
      );
    }
    const { blocked } = consent;
    const blockedSet = new Set(blocked);
    const consented = allRecipients.filter((r) => {
      const formatted = formatPhone(r);
      return !blockedSet.has(r) && !(formatted && blockedSet.has(formatted));
    });
    const messageIds: string[] = [];
    const errors: string[] = [];
    // Count skipped RECIPIENTS (blocked[] can hold both the raw and formatted
    // form of the same person, which would double-count).
    const skipped = allRecipients.length - consented.length;
    if (skipped > 0) {
      errors.push(`${skipped} recipient(s) skipped: opted out`);
    }

    // Drop recipients we cannot resolve to E.164 for this tenant's country.
    // Guessing a country code sends student/financial PII to an unrelated
    // number in another country and bills the school for it.
    const recipients: Array<{ raw: string; phone: string }> = [];
    for (const r of consented) {
      const phone = formatPhone(r);
      if (phone) {
        recipients.push({ raw: r, phone });
      } else {
        errors.push(
          `Recipient skipped: unable to resolve country code${
            defaultCallingCode ? "" : " (tenant country not configured)"
          }`,
        );
      }
    }

    const requestKey = requireDeliveryIdempotencyKey(req);
    const replayIdentity = await buildDeliveryReplayIdentity({
      path: "/send-whatsapp",
      tenantId,
      requestKey,
      payload: {
        recipients: recipients.map(({ phone }) => phone),
        message,
        notification_id,
        media_url,
        template_name,
        template_params,
      },
    });
    const replay = deliveryReplayResponse(
      await reserveDeliveryReplay(
        supabase,
        replayIdentity,
        "/send-whatsapp",
        tenantId,
      ),
    );
    if (replay) {
      return new Response(JSON.stringify(replay.body), {
        status: replay.status,
        headers: {
          ...corsHeaders(req.headers.get("origin")),
          "Content-Type": "application/json",
        },
      });
    }

    // Billable unit = messages Meta ACCEPTED, not recipients we attempted.
    // Recipients skipped before dispatch (tracking-write failure), rejected by
    // Meta, or lost to a network error are not billable — see usage-metering.ts.
    let acceptedSends = 0;
    let acceptedMappingInDoubt = false;

    for (const { raw: recipient, phone: formattedPhone } of recipients) {
      // Generate external message ID for tracking. The suffix comes from the
      // CSPRNG so two sends in one millisecond never share an id (INV-SEC-230).
      const externalMessageId = `wa_${tenantId}_${Date.now()}_${crypto.randomUUID()}`;

      // Create delivery-tracking record in `communication_logs` (the table
      // built for provider/recipient_contact/provider_message_id/status), NOT
      // `notifications` (whose NOT-NULL columns are recipient_id/subject/body
      // and which has no external_message_id/delivery_status/recipient_contact
      // column). R32-06.
      const { data: deliveryLog, error: logError } = await supabase
        .from("communication_logs")
        .insert(
          buildWhatsAppLogRow(
            tenantId,
            senderUserId,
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
      if (!deliveryLogWriteConfirmed({ data: deliveryLog, error: logError })) {
        // Recipient phone numbers are PII. The caller already knows its input,
        // so never echo a phone number into an HTTP error body.
        errors.push("Failed to create delivery tracking for a recipient");
        continue;
      }
      messageIds.push(externalMessageId);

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
            buildWhatsAppMessagesUrl(apiVersion, phoneNumberId),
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

          if (whatsAppSendAccepted(response, result)) {
            // Meta queued this message: it is delivered work and therefore
            // billable, even if the tracking-row update below fails.
            acceptedSends += 1;
            const mapping = await persistAcceptedWhatsAppMapping(supabase, {
              tenantId,
              communicationLogId: deliveryLog.id,
              providerMessageId: result.messages[0].id,
              sentAt: new Date().toISOString(),
            });
            if (mapping !== "mapped") {
              console.error(
                `WhatsApp WAMID mapping is ${mapping}; reconciliation required`,
              );
              acceptedMappingInDoubt = true;
              errors.push(
                "WhatsApp accepted a message, but delivery tracking failed",
              );
            }
          } else {
            // Mark as failed
            const failedWrite = await supabase
              .from("communication_logs")
              .update({
                status: "failed",
                error_message: result.error?.message || "Unknown error",
              })
              .eq("id", deliveryLog?.id)
              .select("id")
              .maybeSingle();
            if (!deliveryLogWriteConfirmed(failedWrite)) {
              console.error(
                "Failed to persist WhatsApp rejection:",
                failedWrite.error,
              );
            }

            errors.push(
              "WhatsApp rejected a message for a recipient",
            );
          }
        } catch (apiError) {
          const apiErrorMessage = apiError instanceof Error
            ? apiError.message
            : String(apiError);
          console.error("WhatsApp API error:", apiError);
          errors.push("WhatsApp delivery failed for a recipient");

          const failedWrite = await supabase
            .from("communication_logs")
            .update({
              status: "failed",
              error_message: apiErrorMessage,
            })
            .eq("id", deliveryLog?.id)
            .select("id")
            .maybeSingle();
          if (!deliveryLogWriteConfirmed(failedWrite)) {
            console.error(
              "Failed to persist WhatsApp API error:",
              failedWrite.error,
            );
          }
        }
      }
    }

    // Track usage via the canonical atomic RPC (increment_usage does not exist;
    // the old call silently no-op'd and left WhatsApp metering broken). Mirror
    // ai-translate's calendar-month period + increment_usage_counter contract.
    //
    // The increment is `acceptedSends`, NOT recipients.length: billing a school
    // for messages Meta rejected (or that never left this function) charges for
    // undelivered work and can exhaust a paid quota with zero sent messages.
    const { error: usageError } = await meterAcceptedWhatsAppSends(
      supabase,
      tenantId,
      acceptedSends,
    );
    if (usageError) {
      console.error("Failed to increment WhatsApp usage counter:", usageError);
      if (acceptedSends > 0) {
        // The provider effect cannot be rolled back. Keep the already-reserved
        // idempotency row unresolved as a durable reconciliation marker and
        // return retryable failure instead of reporting an unmetered paid send
        // as successful. A retry with the same key becomes IN_DOUBT and cannot
        // send the message twice.
        return new Response(
          JSON.stringify({
            success: false,
            in_doubt: true,
            error: "Messages were accepted but usage accounting failed",
          }),
          {
            status: 503,
            headers: {
              ...corsHeaders(req.headers.get("origin")),
              "Content-Type": "application/json",
            },
          },
        );
      }
    }

    if (acceptedMappingInDoubt) {
      // The provider effect exists and the exact repair identity is queued (or
      // its queue write was itself lost). Never complete this delivery replay:
      // the same caller key must not dispatch a second paid message.
      return new Response(
        JSON.stringify({
          success: false,
          in_doubt: true,
          error: "Messages were accepted but delivery tracking is unresolved",
        }),
        {
          status: 503,
          headers: {
            ...corsHeaders(req.headers.get("origin")),
            "Content-Type": "application/json",
          },
        },
      );
    }

    const response: WhatsAppResponse = {
      success: errors.length === 0,
      message_ids: messageIds,
      error: errors.length > 0 ? errors.join("; ") : undefined,
      simulation,
    };
    const responseStatus = errors.length === 0 ? 200 : 207;
    await completeDeliveryReplay(
      supabase,
      replayIdentity,
      "/send-whatsapp",
      responseStatus,
      response,
    );
    return new Response(JSON.stringify(response), {
      status: responseStatus,
      headers: {
        ...corsHeaders(req.headers.get("origin")),
        "Content-Type": "application/json",
      },
    });
  } catch (error) {
    console.error("Error in send-whatsapp function:", error);
    const status = error instanceof DeliveryIdempotencyError
      ? error.status
      : 500;
    return new Response(
      JSON.stringify({
        success: false,
        error: error instanceof DeliveryIdempotencyError && status === 400
          ? error.message
          : "Failed to send WhatsApp message",
      }),
      {
        status,
        headers: {
          ...corsHeaders(req.headers.get("origin")),
          "Content-Type": "application/json",
        },
      },
    );
  }
});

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
