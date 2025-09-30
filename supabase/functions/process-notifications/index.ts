import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
    );

    // Fetch pending notifications (limit 50 per batch)
    const { data: notifications, error: fetchError } = await supabase
      .from("notifications")
      .select("*")
      .eq("status", "pending")
      .limit(50);

    if (fetchError) {
      throw fetchError;
    }

    if (!notifications || notifications.length === 0) {
      return new Response(
        JSON.stringify({ message: "No pending notifications" }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    console.log(`Processing ${notifications.length} notifications...`);

    const results = await Promise.allSettled(
      notifications.map(async (notification) => {
        try {
          // Mark as queued
          await supabase
            .from("notifications")
            .update({ status: "queued" })
            .eq("id", notification.id);

          // Call appropriate function based on channel
          let functionName = "";
          switch (notification.channel) {
            case "email":
              functionName = "send-email";
              break;
            case "sms":
              functionName = "send-sms";
              break;
            case "whatsapp":
              functionName = "send-whatsapp";
              break;
            default:
              throw new Error(`Unsupported channel: ${notification.channel}`);
          }

          // Invoke the appropriate function
          const { error } = await supabase.functions.invoke(functionName, {
            body: {
              recipientId: notification.recipient_id,
              variables: {
                subject: notification.subject,
                message: notification.body,
              },
            },
          });

          if (error) {
            throw error;
          }

          return { id: notification.id, status: "success" };
        } catch (error) {
          // Mark as failed
          const errorMessage = error instanceof Error ? error.message : "Unknown error";
          await supabase
            .from("notifications")
            .update({
              status: "failed",
              error: errorMessage,
            })
            .eq("id", notification.id);

          return { id: notification.id, status: "failed", error: errorMessage };
        }
      })
    );

    const successful = results.filter((r) => r.status === "fulfilled" && r.value.status === "success").length;
    const failed = results.length - successful;

    console.log(`Processed: ${successful} successful, ${failed} failed`);

    return new Response(
      JSON.stringify({
        message: "Notification processing complete",
        total: results.length,
        successful,
        failed,
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error("Error processing notifications:", error);
    const errorMessage = error instanceof Error ? error.message : "Unknown error";
    return new Response(
      JSON.stringify({ error: errorMessage }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
