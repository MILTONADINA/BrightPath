// Edge Function: Process Notifications (HMAC authenticated, fail-closed)
//
// SECURITY: verify_jwt=false + service-role DB writes => HMAC is the ONLY auth
// boundary. Auth fails CLOSED: 503 when WEBHOOK_HMAC_SECRET is unset, 401 when
// the x-signature / x-timestamp headers are missing, invalid, or replayed.
import { serve } from "https://deno.land/std@0.220.0/http/server.ts";
import { corsHeaders } from "../_shared/cors.ts";
import { createSupabaseClient } from "../_shared/supabase-client.ts";
import { verifyHmacAuth } from "./hmac-auth.ts";

// process-notifications uses an extended CORS header set to allow HMAC auth
// headers. Build per-request so the origin allowlist is respected.
const extendedCorsHeaders = (origin: string | null) => ({
  ...corsHeaders(origin),
  "Access-Control-Allow-Headers":
    corsHeaders(origin)["Access-Control-Allow-Headers"] +
    ", x-signature, x-timestamp",
});

serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: extendedCorsHeaders(req.headers.get("origin")) });
  }

  try {
    // --- HMAC authentication (FAIL CLOSED) ---------------------------------
    // This function uses a service-role (RLS-exempt) client to insert into the
    // notifications table and to dispatch emails, so it MUST authenticate every
    // request. It has verify_jwt=false, so HMAC is the ONLY auth boundary.
    //
    // Mirrors the mpesa/mtn/airtel/stripe webhooks: if the shared secret is
    // unset we refuse ALL requests (503) rather than silently skipping auth,
    // and we require a presented signature + timestamp on every request (401)
    // instead of treating their absence as "no auth needed". Previously the
    // verify block was gated on `hmacSecret && signature` with no else-reject,
    // which let any request that simply omitted x-signature (or any request at
    // all when the secret was unconfigured) spoof service-role notifications.
    const body = await req.text();
    const auth = await verifyHmacAuth(
      Deno.env.get("WEBHOOK_HMAC_SECRET"),
      req.headers.get("x-signature"),
      req.headers.get("x-timestamp"),
      body
    );
    if (!auth.ok) {
      if (auth.status === 503) {
        console.error(
          "[process-notifications] WEBHOOK_HMAC_SECRET not configured — rejecting all requests"
        );
      }
      return new Response(JSON.stringify({ error: auth.error }), {
        status: auth.status,
        headers: { ...extendedCorsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
      });
    }

    const data = JSON.parse(body);
    const { notifications } = data;

    if (!notifications || !Array.isArray(notifications)) {
      return new Response(
        JSON.stringify({ error: "Missing notifications array" }),
        {
          status: 400,
          headers: { ...extendedCorsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
        }
      );
    }

    const supabase = createSupabaseClient(true);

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
        headers: { ...extendedCorsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
      }
    );
  } catch (error) {
    console.error("Process notifications error:", error);
    return new Response(
      JSON.stringify({ error: "Processing failed" }),
      {
        status: 500,
        headers: { ...extendedCorsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
      }
    );
  }
});
