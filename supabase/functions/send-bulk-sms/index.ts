import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { fetchWithTimeout } from '../_shared/fetch-with-timeout.ts';
import { edgeConfig } from '../_shared/config.ts';
import { withCors } from "../_shared/cors-guard.ts";

interface SMSRequest {
  recipients: Array<{ phone: string; name: string }>;
  message: string;
  senderId?: string;
}

serve(withCors(async (req) => {

  try {
    const { recipients, message, senderId = "SCHOOL" }: SMSRequest = await req.json();

    if (!recipients || recipients.length === 0) {
      throw new Error("No recipients provided");
    }

    if (!message) {
      throw new Error("No message provided");
    }

    // Sending bulk SMS

    // Initialize Supabase client
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    // Send SMS to each recipient
    const results = await Promise.allSettled(
      recipients.map(async (recipient) => {
        const personalizedMessage = message.replace("{name}", recipient.name);

        // SMS provider integration would go here

        // Log the SMS in database
        const { error: logError } = await supabase.from("sms_logs").insert({
          phone: recipient.phone,
          message: personalizedMessage,
          sender_id: senderId,
          status: "sent",
          sent_at: new Date().toISOString(),
        });

        if (logError) {
          throw logError;
        }

        return {
          phone: recipient.phone,
          status: "sent",
        };
      })
    );

    const successful = results.filter((r) => r.status === "fulfilled").length;
    const failed = results.filter((r) => r.status === "rejected").length;

    return new Response(
      JSON.stringify({
        success: true,
        total: recipients.length,
        successful,
        failed,
        results,
      }),
      {
        headers: { "Content-Type": "application/json" },
      }
    );
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : "Unknown error";
    return new Response(
      JSON.stringify({ error: errorMessage }),
      {
        status: 400,
        headers: { "Content-Type": "application/json" },
      }
    );
  }
}));
