// supabase/functions/send-email-ses/index.ts
import { serve } from "https://deno.land/std@0.220.0/http/server.ts";
import { SESClient, SendEmailCommand } from "npm:@aws-sdk/client-ses";

const ALLOWED_ORIGINS = [
  "https://bright-path-ten.vercel.app",
  "https://marketing-plum-sigma.vercel.app",
  "http://localhost:8080",
  "http://localhost:3000",
];

const corsHeaders = (origin?: string | null) => {
  const allowed =
    origin && ALLOWED_ORIGINS.some((o) => origin.startsWith(o))
      ? origin
      : ALLOWED_ORIGINS[0];
  return {
    "Access-Control-Allow-Origin": allowed,
    "Access-Control-Allow-Headers":
      "authorization, x-client-info, apikey, content-type, x-idempotency-key",
    "Access-Control-Allow-Methods": "POST, GET, OPTIONS, PUT, DELETE, PATCH",
  };
};

interface EmailRequest {
  to: string[];
  subject: string;
  htmlContent: string;
  textContent?: string;
  from: string;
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
    // --- Auth check: require authorization header ---
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(
        JSON.stringify({ success: false, error: "Unauthorized" }),
        {
          status: 401,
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

    // Build email parameters
    const command = new SendEmailCommand({
      Source: body.from,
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
