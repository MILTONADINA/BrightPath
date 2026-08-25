// supabase/functions/send-email-ses/index.ts
import { serve } from "https://deno.land/std@0.220.0/http/server.ts";
import { SendEmailCommand, SESClient } from "npm:@aws-sdk/client-ses";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

import { corsHeaders } from "../_shared/cors.ts";
import {
  buildDeliveryReplayIdentity,
  completeDeliveryReplay,
  DeliveryIdempotencyError,
  deliveryReplayResponse,
  requireDeliveryIdempotencyKey,
  reserveDeliveryReplay,
} from "../_shared/delivery-idempotency.ts";
import { authorizeServiceSendCaller } from "../_shared/send-auth.ts";
import { definiteSesRejection } from "../send-email/provider-rejection.ts";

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
    return new Response(null, {
      headers: corsHeaders(req.headers.get("origin")),
    });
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
    const fromEmail = body.from || Deno.env.get("FROM_EMAIL") ||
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
          Text: body.textContent
            ? {
              Data: body.textContent,
              Charset: "UTF-8",
            }
            : undefined,
        },
      },
      ReplyToAddresses: body.replyTo ? [body.replyTo] : undefined,
    });

    const requestKey = requireDeliveryIdempotencyKey(req);
    const replayIdentity = await buildDeliveryReplayIdentity({
      path: "/send-email-ses",
      requestKey,
      payload: { ...body, from: fromEmail, region },
    });
    const replayDb = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );
    const replay = deliveryReplayResponse(
      await reserveDeliveryReplay(
        replayDb,
        replayIdentity,
        "/send-email-ses",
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

    // Send email
    let result;
    try {
      result = await client.send(command);
    } catch (error) {
      const rejection = definiteSesRejection(error);
      if (!rejection) throw error;
      await completeDeliveryReplay(
        replayDb,
        replayIdentity,
        "/send-email-ses",
        rejection.status,
        rejection.body,
      );
      return new Response(JSON.stringify(rejection.body), {
        headers: {
          ...corsHeaders(req.headers.get("origin")),
          "Content-Type": "application/json",
        },
        status: rejection.status,
      });
    }
    const responseBody = {
      success: true,
      messageId: result.MessageId,
    };
    await completeDeliveryReplay(
      replayDb,
      replayIdentity,
      "/send-email-ses",
      200,
      responseBody,
    );
    return new Response(
      JSON.stringify(responseBody),
      {
        headers: {
          ...corsHeaders(req.headers.get("origin")),
          "Content-Type": "application/json",
        },
        status: 200,
      },
    );
  } catch (error) {
    console.error("[SES] Error sending email:", error);
    const status = error instanceof DeliveryIdempotencyError
      ? error.status
      : 500;
    return new Response(
      JSON.stringify({
        success: false,
        error: error instanceof DeliveryIdempotencyError && status === 400
          ? error.message
          : "Failed to send email",
      }),
      {
        headers: {
          ...corsHeaders(req.headers.get("origin")),
          "Content-Type": "application/json",
        },
        status,
      },
    );
  }
});
