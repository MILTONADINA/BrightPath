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
  buildReplaySafeNotificationRow,
  missingRequiredField,
} from "./notification-row.ts";
import {
  buildNotificationReplayKey,
  completeNotificationReplay,
  reserveNotificationReplay,
} from "./replay-claim.ts";
import {
  emailDeliveryOutcome,
  notificationEmailIdempotencyKey,
} from "./notification-delivery.ts";

// process-notifications uses an extended CORS header set to allow HMAC auth
// headers. Build per-request so the origin allowlist is respected.
const extendedCorsHeaders = (origin: string | null) => ({
  ...corsHeaders(origin),
  "Access-Control-Allow-Headers":
    corsHeaders(origin)["Access-Control-Allow-Headers"] +
    ", x-signature, x-timestamp, x-idempotency-key",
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

    // HMAC timestamps prove freshness but change whenever a legitimate retry
    // is re-signed. Bind replay identity to the caller's stable semantic key
    // plus body so those retries retain the same batch and per-email identity.
    const requestKey = req.headers.get("x-idempotency-key")?.trim();
    if (!requestKey) {
      return new Response(
        JSON.stringify({ error: "X-Idempotency-Key is required" }),
        {
          status: 400,
          headers: {
            ...extendedCorsHeaders(req.headers.get("origin")),
            "Content-Type": "application/json",
          },
        },
      );
    }
    const replayKey = await buildNotificationReplayKey(
      requestKey,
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
    const deliverable: Array<{
      index: number;
      notification: Record<string, unknown>;
      row: Awaited<ReturnType<typeof buildReplaySafeNotificationRow>>;
    }> = [];

    // Validate the full batch before any side effect. Deterministically invalid
    // entries remain cacheable failures; valid entries can still be processed.
    for (let index = 0; index < notifications.length; index++) {
      const candidate = notifications[index];
      if (
        !candidate || typeof candidate !== "object" ||
        Array.isArray(candidate)
      ) {
        results.failed++;
        results.errors.push(`notification at index ${index} must be an object`);
        continue;
      }
      const notification = candidate as Record<string, unknown>;
      const missing = missingRequiredField(notification);
      const missingEmail = notification.email === true &&
          (typeof notification.email_address !== "string" ||
            notification.email_address.trim().length === 0)
        ? "email_address"
        : null;
      if (missing || missingEmail) {
        results.failed++;
        results.errors.push(
          `missing required field '${missing ?? missingEmail}' for recipient ${
            notification.recipient_id ?? "unknown"
          }`,
        );
        continue;
      }
      deliverable.push({
        index,
        notification,
        row: await buildReplaySafeNotificationRow(
          notification,
          replayKey,
          index,
        ),
      });
    }

    // Deliver before persisting. If a later operation fails, send-email's own
    // per-item idempotency key makes a replay safe while this request claim is
    // recorded as retryable so the failed work can genuinely retry.
    let retryableError: string | null = null;
    const inDoubtErrors: string[] = [];
    for (const item of deliverable) {
      if (item.notification.email !== true) continue;
      try {
        const invocation = await supabase.functions.invoke("send-email", {
          body: {
            to: item.notification.email_address,
            subject: item.notification.title,
            text: item.notification.message,
          },
          headers: {
            "x-idempotency-key": notificationEmailIdempotencyKey(
              replayKey,
              item.index,
            ),
          },
        });
        const delivery = await emailDeliveryOutcome(invocation);
        if (delivery.kind === "retryable") {
          retryableError = delivery.detail;
        } else if (delivery.kind === "in_doubt") {
          inDoubtErrors.push(
            `${delivery.detail} for notification at index ${item.index}`,
          );
        }
      } catch (error) {
        retryableError = error instanceof Error ? error.message : String(error);
      }
      if (retryableError) break;
    }

    if (!retryableError && deliverable.length > 0) {
      // One UPSERT statement is atomic for the batch. Deterministic primary
      // keys also make an ambiguous committed-but-response-lost write converge
      // on retry instead of duplicating the in-app notifications.
      const { error: insertError } = await supabase
        .from("notifications")
        .upsert(deliverable.map(({ row }) => row), {
          onConflict: "id",
          ignoreDuplicates: true,
        });
      if (insertError) {
        retryableError = insertError.message ?? "notification insert failed";
      }
    }

    if (retryableError) {
      console.error("Notification processing error:", retryableError);
      results.failed += deliverable.length;
      results.errors.push(retryableError);
      const failurePayload = {
        success: false,
        processed: 0,
        failed: results.failed,
        errors: results.errors,
      };
      // Record the real failure. reserveNotificationReplay atomically reclaims
      // 5xx outcomes for one future retry instead of returning them as cached
      // success or leaving an unobservable in-flight tombstone.
      await completeNotificationReplay(
        supabase,
        replayKey,
        503,
        failurePayload,
      );
      return new Response(
        JSON.stringify(failurePayload),
        {
          status: 503,
          headers: {
            ...extendedCorsHeaders(req.headers.get("origin")),
            "Content-Type": "application/json",
          },
        },
      );
    }

    results.processed = deliverable.length;
    if (inDoubtErrors.length > 0) {
      results.failed += inDoubtErrors.length;
      results.errors.push(...inDoubtErrors);
    }

    const responsePayload = {
      // success reflects reality: only true when every notification persisted.
      success: results.failed === 0,
      processed: results.processed,
      failed: results.failed,
      ...(inDoubtErrors.length > 0 ? { in_doubt: true } : {}),
      ...(results.errors.length > 0 ? { errors: results.errors } : {}),
    };
    // 207 is terminal/cached: uncertain child sends must be reconciled, never
    // reclaimed into a fresh downstream idempotency key and duplicated.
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
