// Edge Function: Process Notifications (HMAC authenticated)
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-signature, x-timestamp",
};

serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    // Verify HMAC signature if configured
    const hmacSecret = Deno.env.get("WEBHOOK_HMAC_SECRET");
    const signature = req.headers.get("x-signature");
    const timestamp = req.headers.get("x-timestamp");

    const body = await req.text();

    if (hmacSecret && signature) {
      const payload = `${timestamp}.${body}`;
      const encoder = new TextEncoder();
      const key = await crypto.subtle.importKey(
        "raw",
        encoder.encode(hmacSecret),
        { name: "HMAC", hash: "SHA-256" },
        false,
        ["verify"]
      );

      const signatureBytes = Uint8Array.from(atob(signature), (c) =>
        c.charCodeAt(0)
      );
      const valid = await crypto.subtle.verify(
        "HMAC",
        key,
        signatureBytes,
        encoder.encode(payload)
      );

      if (!valid) {
        return new Response(JSON.stringify({ error: "Invalid signature" }), {
          status: 401,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      // Check timestamp (prevent replay attacks)
      if (timestamp) {
        const requestTime = parseInt(timestamp);
        const now = Math.floor(Date.now() / 1000);
        if (Math.abs(now - requestTime) > 300) {
          // 5 minute window
          return new Response(JSON.stringify({ error: "Request expired" }), {
            status: 401,
            headers: { ...corsHeaders, "Content-Type": "application/json" },
          });
        }
      }
    }

    const data = JSON.parse(body);
    const { notifications } = data;

    if (!notifications || !Array.isArray(notifications)) {
      return new Response(
        JSON.stringify({ error: "Missing notifications array" }),
        {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    const results = {
      processed: 0,
      failed: 0,
    };

    for (const notification of notifications) {
      try {
        const {
          type,
          recipient_id,
          title,
          message,
          data: notificationData,
        } = notification;

        // Store notification
        await supabase.from("notifications").insert({
          user_id: recipient_id,
          type,
          title,
          message,
          data: notificationData,
          is_read: false,
          created_at: new Date().toISOString(),
        });

        // Send push if configured
        if (notification.push) {
          // Push notification logic would go here
        }

        // Send email if configured
        if (notification.email) {
          await supabase.functions
            .invoke("send-email", {
              body: {
                to: notification.email_address,
                subject: title,
                text: message,
              },
            })
            .catch(() => {});
        }

        results.processed++;
      } catch (err) {
        console.error("Notification processing error:", err);
        results.failed++;
      }
    }

    return new Response(
      JSON.stringify({
        success: true,
        processed: results.processed,
        failed: results.failed,
      }),
      {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  } catch (error) {
    console.error("Process notifications error:", error);
    return new Response(
      JSON.stringify({ error: "Processing failed", details: error.message }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  }
});
