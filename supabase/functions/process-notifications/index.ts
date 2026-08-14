// Edge Function: Process Notifications (HMAC authenticated, fail-closed)
//
// SECURITY: verify_jwt=false + service-role DB writes => HMAC is the ONLY auth
// boundary. Auth fails CLOSED: 503 when WEBHOOK_HMAC_SECRET is unset, 401 when
// the x-signature / x-timestamp headers are missing, invalid, or replayed.
//
// DATA CONTRACT (R31-02): the `notifications` table (see backend/prisma/schema.prisma
// model `notifications` and notification-delivery.service.ts, the canonical writer)
// has columns: recipient_id (UUID, NOT NULL, FK -> public_users.id), subject
// (NOT NULL), body (NOT NULL), type (NOT NULL), tenant_id, channel, status,
// metadata. There is NO user_id / title / message / data / is_read column. The
// previous insert used `{ user_id: recipient_id, title, message, data, is_read }`,
// which (a) left the NOT-NULL `recipient_id` unset and (b) named columns that do
// not exist — so EVERY insert failed the constraint. supabase-js `.insert()`
// resolves with `{ error }` (it does NOT throw on a constraint/unknown-column
// error), and the result was never checked, so `results.processed++` ran for
// every silent failure and the function returned `{ success: true }` while
// persisting zero rows. We now insert the correct columns, destructure the
// `{ error }` result, count only genuine successes, and surface failures.
import { serve } from "https://deno.land/std@0.220.0/http/server.ts";
import { corsHeaders } from "../_shared/cors.ts";
import { createSupabaseClient } from "../_shared/supabase-client.ts";
import { verifyHmacAuth } from "./hmac-auth.ts";
import {
  buildNotificationRow,
  missingRequiredField,
} from "./notification-row.ts";
import {
  buildNotificationReplayKey,
  completeNotificationReplay,
  reserveNotificationReplay,
} from "./replay-claim.ts";

// process-notifications uses an extended CORS header set to allow HMAC auth
// headers. Build per-request so the origin allowlist is respected.
const extendedCorsHeaders = (origin: string | null) => ({
  ...corsHeaders(origin),
  "Access-Control-Allow-Headers":
    corsHeaders(origin)["Access-Control-Allow-Headers"] +
    ", x-signature, x-timestamp",
});

export interface ProcessNotificationsDependencies {
  // deno-lint-ignore no-explicit-any
  supabase?: any;
  hmacSecret?: string | null;
}

export const handleProcessNotifications = async (
  req: Request,
  dependencies: ProcessNotificationsDependencies = {},
) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", {
      headers: extendedCorsHeaders(req.headers.get("origin")),
    });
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
      dependencies.hmacSecret === undefined
        ? Deno.env.get("WEBHOOK_HMAC_SECRET")
        : dependencies.hmacSecret,
      req.headers.get("x-signature"),
      req.headers.get("x-timestamp"),
      body,
    );
    if (!auth.ok) {
      if (auth.status === 503) {
        console.error(
          "[process-notifications] WEBHOOK_HMAC_SECRET not configured — rejecting all requests",
        );
      }
      return new Response(JSON.stringify({ error: auth.error }), {
        status: auth.status,
        headers: {
          ...extendedCorsHeaders(req.headers.get("origin")),
          "Content-Type": "application/json",
        },
      });
    }

    const data = JSON.parse(body);
    const { notifications } = data;

    if (!notifications || !Array.isArray(notifications)) {
      return new Response(
        JSON.stringify({ error: "Missing notifications array" }),
        {
          status: 400,
          headers: {
            ...extendedCorsHeaders(req.headers.get("origin")),
            "Content-Type": "application/json",
          },
        },
      );
    }

    const supabase = dependencies.supabase ?? createSupabaseClient(true);

    // Freshness alone does not prevent replay within the five-minute HMAC
    // window. Atomically reserve the exact authenticated timestamp/body before
    // any notification side effect. Concurrent duplicates either receive the
    // first cached response or back off while its reservation is in flight.
    const replayKey = await buildNotificationReplayKey(
      req.headers.get("x-timestamp")!,
      body,
    );
    const replay = await reserveNotificationReplay(supabase, replayKey);
    if (replay.status === "cached") {
      return new Response(JSON.stringify(replay.response), {
        status: replay.statusCode,
        headers: {
          ...extendedCorsHeaders(req.headers.get("origin")),
          "Content-Type": "application/json",
        },
      });
    }
    if (replay.status === "in_flight") {
      return new Response(
        JSON.stringify({ error: "Notification request already in progress" }),
        {
          status: 409,
          headers: {
            ...extendedCorsHeaders(req.headers.get("origin")),
            "Content-Type": "application/json",
          },
        },
      );
    }

    const results = {
      processed: 0,
      failed: 0,
      errors: [] as string[],
    };

    for (const notification of notifications) {
      try {
        // recipient_id is a NOT-NULL FK to public_users(id); subject/body/type
        // are NOT NULL. Skip (and count as failed) anything that would FK- or
        // NOT-NULL-violate rather than silently dropping it.
        const missing = missingRequiredField(notification);
        if (missing) {
          results.failed++;
          results.errors.push(
            `missing required field '${missing}' for recipient ${
              notification.recipient_id ?? "unknown"
            }`,
          );
          continue;
        }

        const { title, message } = notification;

        // Store notification using the canonical column contract.
        const { error: insertError } = await supabase
          .from("notifications")
          .insert(buildNotificationRow(notification));

        if (insertError) {
          // Insert failed (constraint, FK, unknown column, etc.). supabase-js
          // does NOT throw here — surface it instead of counting a false success.
          console.error(
            "Notification insert error:",
            insertError.message ?? insertError,
          );
          results.failed++;
          results.errors.push(insertError.message ?? "insert failed");
          continue;
        }

        // Send push if configured
        if (notification.push) {
          // Push notification logic would go here
        }

        // Send email if configured (best-effort side channel; failure here does
        // not roll back the persisted in-app notification above).
        if (notification.email) {
          await supabase.functions
            .invoke("send-email", {
              body: {
                to: notification.email_address,
                subject: title,
                text: message,
              },
              headers: { "x-idempotency-key": replayKey },
            })
            .catch(() => {});
        }

        results.processed++;
      } catch (err) {
        console.error("Notification processing error:", err);
        results.failed++;
        results.errors.push(err instanceof Error ? err.message : String(err));
      }
    }

    const responsePayload = {
      // success reflects reality: only true when every notification persisted.
      success: results.failed === 0,
      processed: results.processed,
      failed: results.failed,
      ...(results.errors.length > 0 ? { errors: results.errors } : {}),
    };
    const responseStatus = results.failed > 0 ? 207 : 200;
    await completeNotificationReplay(
      supabase,
      replayKey,
      responseStatus,
      responsePayload,
    );

    return new Response(
      JSON.stringify(responsePayload),
      {
        // 207 Multi-Status when some but not all succeeded; 200 when all clean.
        status: responseStatus,
        headers: {
          ...extendedCorsHeaders(req.headers.get("origin")),
          "Content-Type": "application/json",
        },
      },
    );
  } catch (error) {
    console.error("Process notifications error:", error);
    return new Response(
      JSON.stringify({ error: "Processing failed" }),
      {
        status: 500,
        headers: {
          ...extendedCorsHeaders(req.headers.get("origin")),
          "Content-Type": "application/json",
        },
      },
    );
  }
};

if (import.meta.main) {
  serve((req) => handleProcessNotifications(req));
}
