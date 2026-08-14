// Edge Function: Send Invitation Email
//
// SECURITY (R46-03 — the lone un-hardened send-* sibling): this function drives
// outbound HTML email through BrightPath's Resend/SendGrid account to a
// body-supplied recipient, with attacker-controlled reflected fields
// (inviter_name / role / school_name / invitation_url). The pre-fix code gated
// only on the PRESENCE of an Authorization header, which is NOT authentication —
// the Supabase anon key is shipped in every browser bundle and Flutter binary, so
// any anon-key holder (or any low-privilege authenticated tenant member) could
// POST an arbitrary recipient + arbitrary unescaped HTML and turn the platform's
// sender reputation into phishing-as-a-service.
//
// Hardened to match the rest of the send-* family (send-email / send-whatsapp /
// send-resume-email / send-verification-email + _shared/send-auth.ts):
//   1. VERIFIED INTERNAL CALLER — `authorizeSendCaller(req)` rejects the anon
//      key / missing / invalid tokens FAIL-CLOSED, then this endpoint requires
//      its trusted service-role result. A valid tenant-user JWT is insufficient
//      because the body is not bound to a persisted invitation; accepting it
//      made every student/parent account an authenticated phishing relay.
//   2. OUTPUT ESCAPING — every reflected field is HTML-escaped before it is
//      embedded in the email body, and the invitation_url is validated to be an
//      http(s) URL (rejecting `javascript:` / `data:` and markup injection).
import { serve } from "https://deno.land/std@0.220.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

import { corsHeaders, handleCors } from "../_shared/cors.ts";
import {
  buildDeliveryReplayIdentity,
  completeDeliveryReplay,
  DeliveryIdempotencyError,
  deliveryReplayResponse,
  requireDeliveryIdempotencyKey,
  reserveDeliveryReplay,
} from "../_shared/delivery-idempotency.ts";
import { authorizeSendCaller } from "../_shared/send-auth.ts";
import {
  PROVIDER_UNAVAILABLE_STATUS,
  unconfiguredDelivery,
} from "../_shared/unconfigured-delivery.ts";
import { generateInvitationEmail, isHttpUrl } from "./email-template.ts";
import { isInvitationEmailServiceCaller } from "./service-authorization.ts";

interface SendInvitationEmailRequest {
  tenant_id?: string;
  email: string;
  invitation_url: string;
  inviter_name?: string;
  role: string;
  school_name?: string;
}

serve(async (req: Request) => {
  const corsResponse = handleCors(req);
  if (corsResponse) return corsResponse;

  let deliveryReservationOpen = false;
  try {
    // --- Verified internal-caller gate (fail-closed). The shared gate first
    // authenticates the bearer; this second authorization check deliberately
    // rejects even a valid user JWT. Otherwise a student/parent can supply an
    // arbitrary recipient + link and send a BrightPath-branded phishing email.
    const auth = await authorizeSendCaller(req);
    if (auth.kind === "error") {
      return jsonResponse(req, auth.status, { error: auth.error });
    }
    if (!isInvitationEmailServiceCaller(auth)) {
      return jsonResponse(req, 403, {
        error: "Invitation email dispatch requires an internal service caller",
      });
    }

    const body: SendInvitationEmailRequest = await req.json();
    const {
      tenant_id,
      email,
      invitation_url,
      inviter_name,
      role,
      school_name,
    } = body;

    if (!email || !invitation_url) {
      return jsonResponse(req, 400, { error: "Missing required fields" });
    }

    // The invitation link is reflected into an href; only allow http(s) URLs so
    // a `javascript:`/`data:` scheme (or non-URL markup) can never be embedded.
    if (!isHttpUrl(invitation_url)) {
      return jsonResponse(req, 400, { error: "Invalid invitation_url" });
    }

    const resendApiKey = Deno.env.get("RESEND_API_KEY");
    const sendgridApiKey = Deno.env.get("SENDGRID_API_KEY");
    const fromEmail = Deno.env.get("FROM_EMAIL") || "noreply@brightpath.edu";

    const emailHtml = generateInvitationEmail({
      invitation_url,
      inviter_name: inviter_name || "An administrator",
      role,
      school_name: school_name || "your school",
    });

    if (!resendApiKey && !sendgridApiKey) {
      return jsonResponse(
        req,
        PROVIDER_UNAVAILABLE_STATUS,
        unconfiguredDelivery("Email"),
      );
    }

    const requestKey = requireDeliveryIdempotencyKey(req);
    const replayIdentity = await buildDeliveryReplayIdentity({
      path: "/send-invitation-email",
      tenantId: tenant_id,
      requestKey,
      // The recovery URL can be regenerated for the same account. Its token is
      // deliberately excluded so a retry replays the original delivery result
      // instead of sending a second, conflicting setup link.
      payload: { email: email.trim().toLowerCase(), role, school_name },
    });
    const replayDb = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );
    const replay = deliveryReplayResponse(
      await reserveDeliveryReplay(
        replayDb,
        replayIdentity,
        "/send-invitation-email",
        tenant_id,
      ),
    );
    if (replay) {
      return jsonResponse(
        req,
        replay.status,
        replay.body as Record<string, unknown>,
      );
    }
    deliveryReservationOpen = true;
    const completedResponse = async (
      payload: Record<string, unknown>,
      status = 200,
    ) => {
      await completeDeliveryReplay(
        replayDb,
        replayIdentity,
        "/send-invitation-email",
        status,
        payload,
      );
      deliveryReservationOpen = false;
      return jsonResponse(req, status, payload);
    };

    // Use Resend if available
    if (resendApiKey) {
      const response = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${resendApiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: fromEmail,
          to: email,
          subject: `You're invited to join ${school_name || "BrightPath"}`,
          html: emailHtml,
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        return await completedResponse(
          { success: false, error: "Email provider rejected the invitation" },
          502,
        );
      }

      return await completedResponse({ success: true, message_id: data.id });
    }

    // Use SendGrid as fallback
    if (sendgridApiKey) {
      const response = await fetch("https://api.sendgrid.com/v3/mail/send", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${sendgridApiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          personalizations: [{ to: [{ email }] }],
          from: { email: fromEmail },
          subject: `You're invited to join ${school_name || "BrightPath"}`,
          content: [{ type: "text/html", value: emailHtml }],
        }),
      });

      if (!response.ok) {
        await response.text();
        return await completedResponse(
          { success: false, error: "Email provider rejected the invitation" },
          502,
        );
      }

      return await completedResponse({ success: true });
    }

    // Unreachable in practice (the no-provider case returns an unavailable
    // above), but makes the handler's return type total — `serve` requires every
    // path to resolve to a Response, never undefined.
    return jsonResponse(req, 500, { error: "No email provider configured" });
  } catch (error) {
    console.error("Send invitation email error:", error);
    if (deliveryReservationOpen) {
      return jsonResponse(req, 409, {
        success: false,
        in_doubt: true,
        error: "Invitation delivery may have been accepted",
      });
    }
    const status = error instanceof DeliveryIdempotencyError
      ? error.status
      : 500;
    return jsonResponse(req, status, { error: "Failed to send email" });
  }
});

function jsonResponse(
  req: Request,
  status: number,
  payload: Record<string, unknown>,
): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      ...corsHeaders(req.headers.get("origin")),
      "Content-Type": "application/json",
    },
  });
}

// isHttpUrl / escapeHtml / generateInvitationEmail live in ./email-template.ts
// (a non-serving module) so they are unit-testable without loading this serving
// entrypoint. (R46-03)
