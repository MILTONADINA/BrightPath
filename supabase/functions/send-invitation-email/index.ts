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
//   1. AUTHENTICATED CALLER — `authorizeSendCaller(req)` verifies a real user JWT
//      (or the trusted service-role token) and rejects the anon key / missing /
//      invalid tokens FAIL-CLOSED (it also 503s without service-role config).
//   2. PER-RECIPIENT RATE LIMIT — a user caller is bounded by `checkRateLimit`
//      keyed per recipient, capping inbox spam / Resend abuse (service exempt).
//   3. OUTPUT ESCAPING — every reflected field is HTML-escaped before it is
//      embedded in the email body, and the invitation_url is validated to be an
//      http(s) URL (rejecting `javascript:` / `data:` and markup injection).
import { serve } from "https://deno.land/std@0.220.0/http/server.ts";

import { corsHeaders, handleCors } from "../_shared/cors.ts";
import { authorizeSendCaller, checkRateLimit } from "../_shared/send-auth.ts";
import { generateInvitationEmail, isHttpUrl } from "./email-template.ts";

interface SendInvitationEmailRequest {
  email: string;
  invitation_url: string;
  inviter_name?: string;
  role: string;
  school_name?: string;
}

serve(async (req: Request) => {
  const corsResponse = handleCors(req);
  if (corsResponse) return corsResponse;

  try {
    // --- Authenticated-caller gate (fail-closed). Rejects missing/invalid
    // tokens and the publicly-shipped anon key; 503s without service-role
    // config. Replaces the pre-fix header-presence-only check. ---
    const auth = await authorizeSendCaller(req);
    if (auth.kind === "error") {
      return jsonResponse(req, auth.status, { error: auth.error });
    }

    const body: SendInvitationEmailRequest = await req.json();
    const { email, invitation_url, inviter_name, role, school_name } = body;

    if (!email || !invitation_url) {
      return jsonResponse(req, 400, { error: "Missing required fields" });
    }

    // The invitation link is reflected into an href; only allow http(s) URLs so
    // a `javascript:`/`data:` scheme (or non-URL markup) can never be embedded.
    if (!isHttpUrl(invitation_url)) {
      return jsonResponse(req, 400, { error: "Invalid invitation_url" });
    }

    // --- Per-recipient rate limit: bound how fast a single user caller can fan
    // out invitations to a given recipient (the service-role caller is exempt). ---
    if (
      auth.kind === "user" &&
      !checkRateLimit(`invite-email:${email.toLowerCase()}`)
    ) {
      return jsonResponse(req, 429, {
        error: "Too many requests. Please try again later.",
      });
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
      // Simulation mode
      console.warn("SIMULATED EMAIL:", {
        to: email,
        subject: "You're invited!",
        body: emailHtml,
      });
      return jsonResponse(req, 200, {
        success: true,
        simulation: true,
        message: "Email simulated (no API key configured)",
      });
    }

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
        throw new Error(data.message || "Failed to send email");
      }

      return jsonResponse(req, 200, { success: true, message_id: data.id });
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
        const error = await response.text();
        throw new Error(`SendGrid error: ${error}`);
      }

      return jsonResponse(req, 200, { success: true });
    }

    // Unreachable in practice (the no-provider case returns in simulation mode
    // above), but makes the handler's return type total — `serve` requires every
    // path to resolve to a Response, never undefined.
    return jsonResponse(req, 500, { error: "No email provider configured" });
  } catch (error) {
    console.error("Send invitation email error:", error);
    return jsonResponse(req, 500, { error: "Failed to send email" });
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
