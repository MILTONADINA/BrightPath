// Edge Function: Send SMS
import { serve } from "https://deno.land/std@0.220.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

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
import {
  callingCodeFor,
  formatPhoneNumber,
} from "../send-whatsapp/phone-format.ts";
import { classifyInfobipResult } from "./infobip-result.ts";
import { smsTrackingWriteConfirmed } from "./tracking-write.ts";

interface SendSMSRequest {
  phone_number: string;
  message: string;
  tenant_id?: string;
}

serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", {
      headers: corsHeaders(req.headers.get("origin")),
    });
  }

  try {
    // SECURITY (R9-23): verify the caller's JWT (or service-role token) instead
    // of merely checking that an Authorization header is present. A bare
    // header-presence check let any anon-key holder send billable SMS to any
    // number on any tenant (toll-fraud / SMS-bomb). For user callers the tenant
    // is derived from the authenticated identity — never trusted from the body.
    const auth = await authorizeServiceSendCaller(req);
    if (auth.kind === "error") {
      return new Response(JSON.stringify({ error: auth.error }), {
        status: auth.status,
        headers: {
          ...corsHeaders(req.headers.get("origin")),
          "Content-Type": "application/json",
        },
      });
    }
    const body: SendSMSRequest = await req.json();
    const { phone_number, message } = body;
    // For user callers, bind the log to the caller's OWN tenant (ignore any
    // body-supplied tenant_id — a cross-tenant IDOR). Trusted service callers
    // (cron) may still pass the tenant they are processing on behalf of.
    const tenant_id = body.tenant_id;

    if (!phone_number || !message) {
      return new Response(
        JSON.stringify({
          error: "Missing required fields: phone_number, message",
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

    const africasTalkingApiKey = Deno.env.get("AFRICASTALKING_API_KEY");
    const africasTalkingUsername = Deno.env.get("AFRICASTALKING_USERNAME");
    const infobipApiKey = Deno.env.get("INFOBIP_API_KEY");
    const infobipBaseUrl = Deno.env.get("INFOBIP_BASE_URL");

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // A service caller must name the tenant it is acting for. Without that
    // context a national-format number is ambiguous and consent cannot be
    // evaluated safely.
    if (!tenant_id) {
      return new Response(
        JSON.stringify({ success: false, error: "Tenant context is required" }),
        {
          status: 400,
          headers: {
            ...corsHeaders(req.headers.get("origin")),
            "Content-Type": "application/json",
          },
        },
      );
    }

    const { data: tenant, error: tenantError } = await supabase
      .from("tenants")
      .select("country_code")
      .eq("id", tenant_id)
      .maybeSingle();
    if (tenantError) {
      throw new Error("Failed to resolve tenant country");
    }
    if (!tenant) {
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

    const normalizedPhone = formatPhoneNumber(
      phone_number,
      callingCodeFor(tenant.country_code),
    );
    if (!normalizedPhone) {
      return new Response(
        JSON.stringify({
          success: false,
          error: "Phone number cannot be resolved for the tenant country",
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
    const formattedPhone = `+${normalizedPhone}`;

    // Confirm the tracking row itself. supabase-js resolves write failures, so
    // try/catch around a bare insert silently treated `{ error }` as success.
    const createSmsLog = async (
      status: string,
      provider: string,
      messageId?: string,
    ): Promise<string | null> => {
      const result = await supabase.from("sms_logs").insert({
        tenant_id,
        phone_number: formattedPhone,
        message: message.substring(0, 500),
        status,
        provider,
        external_id: messageId,
      }).select("id").maybeSingle();
      return smsTrackingWriteConfirmed(result) ? result.data.id : null;
    };
    const updateSmsLog = async (
      id: string,
      values: Record<string, unknown>,
    ): Promise<boolean> => {
      const result = await supabase.from("sms_logs").update(values)
        .eq("id", id)
        .eq("tenant_id", tenant_id)
        .select("id")
        .maybeSingle();
      return smsTrackingWriteConfirmed(result);
    };

    // Server-side consent enforcement (2026-07-23): an EXPLICIT opt-out
    // (revoked data_processing_consents row, no re-grant) blocks the send here
    // regardless of any client-side check. Absence of consent rows allows
    // (legitimate-interest default for school operational messages). Both the
    // raw and formatted phone are checked — profiles.phone format varies.
    const consent = await filterOptedOutPhones(
      supabase,
      tenant_id,
      [...new Set([formattedPhone, phone_number])],
      "sms",
      callingCodeFor(tenant.country_code),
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
    if (blocked.length > 0) {
      if (!await createSmsLog("blocked_optout", "consent")) {
        throw new Error("Failed to record blocked SMS");
      }
      return new Response(
        JSON.stringify({
          success: false,
          blocked: true,
          reason: "recipient_opted_out",
          message: "Recipient has opted out of SMS messages",
        }),
        {
          status: 200,
          headers: {
            ...corsHeaders(req.headers.get("origin")),
            "Content-Type": "application/json",
          },
        },
      );
    }

    const africasTalkingConfigured = !!(
      africasTalkingApiKey && africasTalkingUsername
    );
    const infobipConfigured = !!(infobipApiKey && infobipBaseUrl);
    if (!africasTalkingConfigured && !infobipConfigured) {
      if (!await createSmsLog("failed", "unconfigured")) {
        throw new Error("Failed to record unavailable SMS delivery");
      }
      return new Response(
        JSON.stringify(unconfiguredDelivery("SMS")),
        {
          status: PROVIDER_UNAVAILABLE_STATUS,
          headers: {
            ...corsHeaders(req.headers.get("origin")),
            "Content-Type": "application/json",
          },
        },
      );
    }

    const requestKey = requireDeliveryIdempotencyKey(req);
    const replayIdentity = await buildDeliveryReplayIdentity({
      path: "/send-sms",
      tenantId: tenant_id,
      requestKey,
      payload: { to: formattedPhone, message },
    });
    const replay = deliveryReplayResponse(
      await reserveDeliveryReplay(
        supabase,
        replayIdentity,
        "/send-sms",
        tenant_id,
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
    const completedResponse = async (
      body: Record<string, unknown>,
      status = 200,
    ) => {
      await completeDeliveryReplay(
        supabase,
        replayIdentity,
        "/send-sms",
        status,
        body,
      );
      return new Response(JSON.stringify(body), {
        status,
        headers: {
          ...corsHeaders(req.headers.get("origin")),
          "Content-Type": "application/json",
        },
      });
    };

    // Persist recipient/message state BEFORE the irreversible provider effect.
    // A failed insert leaves the replay key open and prevents the send. If the
    // post-send update fails, this pending row is the reconciliation record.
    const provider = africasTalkingConfigured ? "africastalking" : "infobip";
    const trackingId = await createSmsLog("pending", provider);
    if (!trackingId) {
      throw new DeliveryIdempotencyError(
        "SMS tracking reservation failed",
        503,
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
        },
      );

      const data = await response.json();

      if (response.ok && data.SMSMessageData?.Recipients?.[0]) {
        const recipient = data.SMSMessageData.Recipients[0];
        const tracked = await updateSmsLog(trackingId, {
          status: recipient.status === "Success" ? "sent" : "failed",
          external_id: recipient.messageId,
        });
        if (!tracked) {
          return trackingInDoubtResponse(req);
        }

        return await completedResponse(
          {
            success: recipient.status === "Success",
            message_id: recipient.messageId,
            cost: recipient.cost,
          },
        );
      }

      // A 2xx without a recipient result has unknown effect. Leave both the
      // pending tracking row and replay reservation unresolved so a retry cannot
      // double-send. A definite HTTP failure can be closed as failed.
      if (response.ok) return trackingInDoubtResponse(req);
      if (!await updateSmsLog(trackingId, { status: "failed" })) {
        return trackingInDoubtResponse(req);
      }
      return await completedResponse(
        { success: false, error: "SMS provider rejected the request" },
        502,
      );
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
      const outcome = classifyInfobipResult(response.ok, data);
      if (response.ok && !outcome.messageId) {
        return trackingInDoubtResponse(req);
      }
      if (
        !await updateSmsLog(trackingId, {
          status: outcome.logStatus,
          external_id: outcome.messageId,
        })
      ) {
        return trackingInDoubtResponse(req);
      }

      return await completedResponse(
        {
          success: outcome.success,
          message_id: outcome.messageId,
        },
      );
    }

    throw new Error("No SMS provider configured");
  } catch (error) {
    console.error("Send SMS error:", error);
    const status = error instanceof DeliveryIdempotencyError
      ? error.status
      : 500;
    return new Response(
      JSON.stringify({
        error: error instanceof DeliveryIdempotencyError && status === 400
          ? error.message
          : "Failed to send SMS",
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

function trackingInDoubtResponse(req: Request): Response {
  return new Response(
    JSON.stringify({
      success: false,
      in_doubt: true,
      error: "SMS delivery requires reconciliation",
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
