// Edge Function: Send Email
import { serve } from "https://deno.land/std@0.220.0/http/server.ts";
import { corsHeaders, handleCors } from "../_shared/cors.ts";
import { authorizeSendCaller, checkRateLimit } from "../_shared/send-auth.ts";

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
    const auth = await authorizeSendCaller(req);
    if (auth.kind === "error") {
      return new Response(JSON.stringify({ error: auth.error }), {
        status: auth.status,
        headers: { ...corsHeaders(req.headers.get('origin')), "Content-Type": "application/json" },
      });
    }
    if (auth.kind === "user" && !checkRateLimit(`email:${auth.userId}`)) {
      return new Response(
        JSON.stringify({ error: "Too many requests. Please try again later." }),
        {
          status: 429,
          headers: { ...corsHeaders(req.headers.get('origin')), "Content-Type": "application/json" },
        }
      );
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
          headers: { ...corsHeaders(req.headers.get('origin')), "Content-Type": "application/json" },
        }
      );
    }

    const resendApiKey = Deno.env.get("RESEND_API_KEY");
    const sendgridApiKey = Deno.env.get("SENDGRID_API_KEY");
    // SECURITY (R9-24): never let a USER caller choose the From address (sender
    // spoofing). Only the trusted service-role caller may override the sender;
    // every other caller is pinned to the server-configured FROM_EMAIL.
    const fromEmail =
      (auth.kind === "service" && from) ||
      Deno.env.get("FROM_EMAIL") ||
      "noreply@brightpath.edu";

    const recipients = Array.isArray(to) ? to : [to];

    if (!resendApiKey && !sendgridApiKey) {
      // Simulation mode
      console.warn("SIMULATED EMAIL:", {
        to: recipients,
        subject,
        body: html || text,
      });
      return new Response(
        JSON.stringify({
          success: true,
          simulation: true,
          message: "Email simulated",
        }),
        {
          status: 200,
          headers: { ...corsHeaders(req.headers.get('origin')), "Content-Type": "application/json" },
        }
      );
    }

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

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.message || "Resend error");
      }

      return new Response(JSON.stringify({ success: true, id: data.id }), {
        status: 200,
        headers: { ...corsHeaders(req.headers.get('origin')), "Content-Type": "application/json" },
      });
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
        const error = await response.text();
        throw new Error(`SendGrid error: ${error}`);
      }

      return new Response(JSON.stringify({ success: true }), {
        status: 200,
        headers: { ...corsHeaders(req.headers.get('origin')), "Content-Type": "application/json" },
      });
    }

    // Unreachable in practice (the no-provider case returns in simulation mode
    // above), but makes the handler's return type total — `serve` requires every
    // path to resolve to a Response, never undefined.
    return new Response(
      JSON.stringify({ error: "No email provider configured" }),
      {
        status: 500,
        headers: { ...corsHeaders(req.headers.get('origin')), "Content-Type": "application/json" },
      }
    );
  } catch (error) {
    console.error("Send email error:", error);
    return new Response(
      JSON.stringify({ error: "Failed to send email" }),
      {
        status: 500,
        headers: { ...corsHeaders(req.headers.get('origin')), "Content-Type": "application/json" },
      }
    );
  }
});
