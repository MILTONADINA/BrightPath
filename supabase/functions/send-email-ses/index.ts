// supabase/functions/send-email-ses/index.ts
import { serve } from "https://deno.land/std@0.220.0/http/server.ts";
import { SESClient, SendEmailCommand } from "npm:@aws-sdk/client-ses";

import { corsHeaders } from "../_shared/cors.ts";
import { authorizeSendCaller, checkRateLimit } from "../_shared/send-auth.ts";

interface EmailRequest {
  to: string[];
  subject: string;
  htmlContent: string;
  textContent?: string;
  from?: string;
  cc?: string[];
  bcc?: string[];
  replyTo?: string;
  region?: string;
}

serve(async (req) => {
  // Handle CORS preflight
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders(req.headers.get("origin")) });
  }

  try {
    // SECURITY (R16-08, mirrors R9-24 on send-email/send-sms): verify the
    // caller's JWT (or service-role token) instead of merely checking header
    // presence. A bare presence check let any anon-key holder (the public anon
    // key embedded in every web/Flutter bundle) send real email through the
    // platform's AWS SES account — and, because `from` was caller-controlled,
    // spoof any SES-verified sender domain for phishing, with no rate limit.
    // Below we (a) reject unauthenticated callers via the shared gate,
    // (b) rate-limit user callers, and (c) only honor a caller-supplied `from`
    // for the trusted service-role caller.
    const auth = await authorizeSendCaller(req);
    if (auth.kind === "error") {
      return new Response(
        JSON.stringify({ success: false, error: auth.error }),
        {
          status: auth.status,
          headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
        }
      );
    }
    if (auth.kind === "user" && !checkRateLimit(`email-ses:${auth.userId}`)) {
      return new Response(
        JSON.stringify({ success: false, error: "Too many requests. Please try again later." }),
        {
          status: 429,
          headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
        }
      );
    }

    const body: EmailRequest = await req.json();

    // Get AWS credentials from environment
    const accessKeyId = Deno.env.get("AWS_ACCESS_KEY_ID");
    const secretAccessKey = Deno.env.get("AWS_SECRET_ACCESS_KEY");
    const region = body.region || Deno.env.get("AWS_SES_REGION") || "us-east-1";

    if (!accessKeyId || !secretAccessKey) {
      throw new Error("AWS credentials not configured");
    }

    // Initialize SES client
    const client = new SESClient({
      region,
      credentials: {
        accessKeyId,
        secretAccessKey,
      },
    });

    // SECURITY (R16-08): never let a USER caller choose the From address
    // (sender spoofing). Only the trusted service-role caller may override the
    // sender; every other caller is pinned to the server-configured FROM_EMAIL.
    const fromEmail =
      (auth.kind === "service" && body.from) ||
      Deno.env.get("FROM_EMAIL") ||
      "noreply@brightpath.edu";

    // Build email parameters
    const command = new SendEmailCommand({
      Source: fromEmail,
      Destination: {
        ToAddresses: body.to,
        CcAddresses: body.cc,
        BccAddresses: body.bcc,
      },
      Message: {
        Subject: {
          Data: body.subject,
          Charset: "UTF-8",
        },
        Body: {
          Html: {
            Data: body.htmlContent,
            Charset: "UTF-8",
          },
          Text: body.textContent ? {
            Data: body.textContent,
            Charset: "UTF-8",
          } : undefined,
        },
      },
      ReplyToAddresses: body.replyTo ? [body.replyTo] : undefined,
    });

    // Send email
    const result = await client.send(command);

    return new Response(
      JSON.stringify({
        success: true,
        messageId: result.MessageId,
      }),
      {
        headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
        status: 200,
      }
    );
  } catch (error) {
    console.error("[SES] Error sending email:", error);

    return new Response(
      JSON.stringify({
        success: false,
        error: "Failed to send email",
      }),
      {
        headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
        status: 500,
      }
    );
  }
});
