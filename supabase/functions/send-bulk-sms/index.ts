import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface SMSRequest {
  recipients: Array<{ phone: string; name: string }>;
  message: string;
  senderId?: string;
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { recipients, message, senderId = "SCHOOL" }: SMSRequest = await req.json();

    if (!recipients || recipients.length === 0) {
      throw new Error("No recipients provided");
    }

    if (!message) {
      throw new Error("No message provided");
    }

    console.log(`Sending SMS to ${recipients.length} recipients`);

    // Initialize Supabase client
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    // Send SMS to each recipient
    const results = await Promise.allSettled(
      recipients.map(async (recipient) => {
        const personalizedMessage = message.replace("{name}", recipient.name);

        // Here you would integrate with your SMS provider
        // Example: Africa's Talking, Twilio, etc.
        console.log(`Sending SMS to ${recipient.phone}: ${personalizedMessage}`);

        // Log the SMS in database
        const { error: logError } = await supabase.from("sms_logs").insert({
          phone: recipient.phone,
          message: personalizedMessage,
          sender_id: senderId,
          status: "sent",
          sent_at: new Date().toISOString(),
        });

        if (logError) {
          console.error("Error logging SMS:", logError);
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
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  } catch (error: any) {
    console.error("Error in send-bulk-sms:", error);
    return new Response(
      JSON.stringify({ error: error.message }),
      {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  }
});