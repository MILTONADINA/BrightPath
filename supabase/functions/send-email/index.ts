// Edge Function: Send Email
import { serve } from "https://deno.land/std@0.220.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { corsHeaders, handleCors } from "../_shared/cors.ts";
import {
  buildDeliveryReplayIdentity,
  completeDeliveryReplay,
  completeRetryableDeliveryReplay,
  DeliveryIdempotencyError,
  deliveryReplayResponse,
  requireDeliveryIdempotencyKey,
  reserveDeliveryReplay,
} from "../_shared/delivery-idempotency.ts";
import { authorizeServiceSendCaller } from "../_shared/send-auth.ts";
import {
  PROVIDER_UNAVAILABLE_STATUS,
  unconfiguredDelivery,
} from "../_shared/unconfigured-delivery.ts";
import { emailProviderRejection } from "./provider-rejection.ts";

const PROVIDER_RETRY_BACKOFF_MS = 30_000;

interface SendEmailRequest {
  to: string | string[];
  subject: string;
  html?: string;
  text?: string;
  from?: string;
  reply_to?: string;
}

serve(async (req: Request) => {
  const corsResponse = handleCors(req);
  if (corsResponse) return corsResponse;

  try {
    // SECURITY (R9-24): verify the caller's JWT (or service-role token) instead
    // of merely checking header presence. A bare presence check let any anon-key
    // holder send real email through the school's Resend/SendGrid account — and,
    // because `from` was caller-controlled, spoof the school's verified sender
    // domain for phishing. Below we (a) reject unauthenticated callers and
    // (b) only honor a caller-supplied `from` for trusted service callers.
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
    const body: SendEmailRequest = await req.json();
    const { to, subject, html, text, from, reply_to } = body;

    if (!to || !subject || (!html && !text)) {
      return new Response(
        JSON.stringify({
          error: "Missing required fields: to, subject, and html or text",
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

    const resendApiKey = Deno.env.get("RESEND_API_KEY");
    const sendgridApiKey = Deno.env.get("SENDGRID_API_KEY");
    // SECURITY (R9-24): never let a USER caller choose the From address (sender
    // spoofing). Only the trusted service-role caller may override the sender;
    // every other caller is pinned to the server-configured FROM_EMAIL.
    const fromEmail = from || Deno.env.get("FROM_EMAIL") ||
      "noreply@brightpath.edu";

    const recipients = Array.isArray(to) ? to : [to];

    if (!resendApiKey && !sendgridApiKey) {
      return new Response(
        JSON.stringify(unconfiguredDelivery("Email")),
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
      path: "/send-email",
      requestKey,
      payload: { recipients, subject, html, text, fromEmail, reply_to },
    });
    const replayDb = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );
    const replay = deliveryReplayResponse(
      await reserveDeliveryReplay(replayDb, replayIdentity, "/send-email"),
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
        replayDb,
        replayIdentity,
        "/send-email",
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
    const rejectedResponse = async (
      provider: "Resend" | "SendGrid",
      providerStatus: number,
    ) => {
      const rejection = emailProviderRejection(provider, providerStatus);
      if (rejection.retryable) {
        await completeRetryableDeliveryReplay(
          replayDb,
          replayIdentity,
          "/send-email",
          rejection.status,
          rejection.body,
          PROVIDER_RETRY_BACKOFF_MS,
        );
        return new Response(JSON.stringify(rejection.body), {
          status: rejection.status,
          headers: {
            ...corsHeaders(req.headers.get("origin")),
            "Content-Type": "application/json",
            "Retry-After": String(PROVIDER_RETRY_BACKOFF_MS / 1000),
          },
        });
      }
      return completedResponse(rejection.body, rejection.status);
    };

    if (resendApiKey) {
      const response = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${resendApiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: fromEmail,
          to: recipients,
          subject,
          html,
          text,
          reply_to,
        }),
      });

      if (!response.ok) {
        return await rejectedResponse("Resend", response.status);
      }
      const data = await response.json();

      return await completedResponse({ success: true, id: data.id });
    }

    if (sendgridApiKey) {
      const response = await fetch("https://api.sendgrid.com/v3/mail/send", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${sendgridApiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          personalizations: [{ to: recipients.map((email) => ({ email })) }],
          from: { email: fromEmail },
          reply_to: reply_to ? { email: reply_to } : undefined,
          subject,
          content: [
            html
              ? { type: "text/html", value: html }
              : { type: "text/plain", value: text },
          ],
        }),
      });

      if (!response.ok) {
        return await rejectedResponse("SendGrid", response.status);
      }

      return await completedResponse({ success: true });
    }

    // Unreachable in practice (the no-provider case returns an unavailable
    // above), but makes the handler's return type total — `serve` requires every
    // path to resolve to a Response, never undefined.
    return new Response(
      JSON.stringify({ error: "No email provider configured" }),
      {
        status: 500,
        headers: {
          ...corsHeaders(req.headers.get("origin")),
          "Content-Type": "application/json",
        },
      },
    );
  } catch (error) {
    console.error("Send email error:", error);
    const status = error instanceof DeliveryIdempotencyError
      ? error.status
      : 500;
    return new Response(
      JSON.stringify({
        error: error instanceof DeliveryIdempotencyError && status === 400
          ? error.message
          : "Failed to send email",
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
