// Edge Function: Send Email
import { serve } from "https://deno.land/std@0.220.0/http/server.ts";
import { corsHeaders, handleCors } from "../_shared/cors.ts";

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
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(
        JSON.stringify({ error: "Missing authorization header" }),
        {
          status: 401,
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
    const fromEmail =
      from || Deno.env.get("FROM_EMAIL") || "noreply@brightpath.edu";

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
  } catch (error) {
    console.error("Send email error:", error);
    return new Response(
      JSON.stringify({ error: "Failed to send email", details: error.message }),
      {
        status: 500,
        headers: { ...corsHeaders(req.headers.get('origin')), "Content-Type": "application/json" },
      }
    );
  }
});
