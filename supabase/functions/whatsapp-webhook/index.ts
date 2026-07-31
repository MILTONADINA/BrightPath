/**
 * WhatsApp Webhook Handler Edge Function
 *
 * Handles incoming webhooks from WhatsApp Business API for:
 * - Message delivery status updates
 * - Read receipts
 * - Error notifications
 *
 * Webhooks are server-to-server — no CORS headers are needed or sent.
 */

import { serve } from "https://deno.land/std@0.220.0/http/server.ts";
import {
  createClient,
  SupabaseClient,
} from "https://esm.sh/@supabase/supabase-js@2.39.3";
import { verifyGetSubscription, verifyPostSignature } from "./verify.ts";
import { buildIncomingLogRow } from "./incoming-log.ts";
import {
  classifyInboundInsert,
  classifyInboundLookup,
} from "./incoming-persistence.ts";
import { statusWriteConfirmed } from "./status-write-result.ts";

// Webhooks are server-to-server — no CORS headers are needed or sent.
const JSON_HEADERS = { "Content-Type": "application/json" };

interface WhatsAppWebhookEntry {
  id: string;
  changes: Array<{
    value: {
      messaging_product: string;
      metadata: {
        display_phone_number: string;
        phone_number_id: string;
      };
      statuses?: Array<{
        id: string;
        status: "sent" | "delivered" | "read" | "failed";
        timestamp: string;
        recipient_id: string;
        errors?: Array<{
          code: number;
          title: string;
          message: string;
        }>;
      }>;
      messages?: Array<{
        from: string;
        id: string;
        timestamp: string;
        text?: { body: string };
        type: string;
      }>;
    };
    field: string;
  }>;
}

interface WebhookPayload {
  object: string;
  entry: WhatsAppWebhookEntry[];
}

serve(async (req) => {
  try {
    // Handle webhook verification (GET request from Meta)
    if (req.method === "GET") {
      const url = new URL(req.url);
      const mode = url.searchParams.get("hub.mode");
      const token = url.searchParams.get("hub.verify_token");
      const challenge = url.searchParams.get("hub.challenge");

      // FAIL CLOSED (R6-34): the verify token is mandatory and is compared in
      // constant time. There is no hardcoded fallback — falling back to a
      // committed literal would let anyone reading the public repo confirm a
      // webhook subscription against Meta if the env var were unset.
      const result = verifyGetSubscription(
        Deno.env.get("WHATSAPP_VERIFY_TOKEN"),
        mode,
        token,
        challenge,
      );

      if (!result.ok) {
        if (result.status === 503) {
          console.error(
            "[WhatsApp Webhook] WHATSAPP_VERIFY_TOKEN not configured — rejecting verification",
          );
        }
        return new Response(result.error, {
          status: result.status,
          headers: JSON_HEADERS,
        });
      }

      console.warn("Webhook verified");
      return new Response(result.challenge, {
        status: 200,
        headers: { "Content-Type": "text/plain" },
      });
    }

    // Handle webhook events (POST request)
    if (req.method === "POST") {
      // --- X-Hub-Signature-256 verification ---
      // FAIL CLOSED (R6-34): secret mandatory; signature compared in constant
      // time to close the timing side-channel on X-Hub-Signature-256 forgery.
      const signature = req.headers.get("X-Hub-Signature-256");
      const body = await req.text();

      const verification = await verifyPostSignature(
        Deno.env.get("WHATSAPP_APP_SECRET"),
        signature,
        body,
      );
      if (!verification.ok) {
        if (verification.status === 503) {
          console.error(
            "[WhatsApp Webhook] WHATSAPP_APP_SECRET not configured — rejecting request",
          );
        } else {
          console.warn(`[WhatsApp Webhook] REJECTED — ${verification.error}`);
        }
        return new Response(verification.error, {
          status: verification.status,
          headers: JSON_HEADERS,
        });
      }

      const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
      const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
      const supabase = createClient(supabaseUrl, supabaseServiceKey);

      const payload: WebhookPayload = JSON.parse(body);

      // Verify this is from WhatsApp
      if (payload.object !== "whatsapp_business_account") {
        return new Response("Invalid payload", {
          status: 400,
          headers: JSON_HEADERS,
        });
      }

      // Track whether any status or inbound-message write failed. For inbound
      // rows, communication_logs.tenant_id is NOT NULL (20260324000001), so
      // an unmatched business number cannot be stored here. Rather than ack
      // with 200 and silently drop the message, we return a 5xx so Meta redelivers
      // — a later retry (or a transient DB error clearing) lets the message land
      // once the tenant's number is configured / the write succeeds. R32-07.
      let webhookPersistFailed = false;

      // Process each entry
      for (const entry of payload.entry) {
        for (const change of entry.changes) {
          if (change.field !== "messages") continue;

          const value = change.value;

          // Process status updates
          if (value.statuses) {
            for (const status of value.statuses) {
              console.warn(`Status update: ${status.id} -> ${status.status}`);

              const errorMessage = status.errors?.[0]?.message || null;

              // Update the delivery status directly on `communication_logs`,
              // mirroring the send-whatsapp writer. The former
              // update_whatsapp_delivery_status RPC is defined NOWHERE in the
              // repo, so every status callback errored and delivery never
              // advanced past 'sent'. `provider_message_id` holds the WhatsApp
              // wamid (set on send once the Cloud API responds), which is the
              // same `status.id` Meta echoes back here. R32-08.
              const statusWrite = await supabase
                .from("communication_logs")
                .update({
                  status: status.status,
                  error_message: errorMessage,
                  delivered_at:
                    status.status === "delivered" || status.status === "read"
                      ? new Date(Number(status.timestamp) * 1000).toISOString()
                      : null,
                })
                .eq("provider_message_id", status.id)
                .select("id");

              if (statusWrite.error) {
                console.error("Failed to update status:", statusWrite.error);
              }
              if (!statusWriteConfirmed(statusWrite)) {
                if (!statusWrite.error) {
                  console.error(
                    `No communication log matched WhatsApp status ${status.id}`,
                  );
                }
                webhookPersistFailed = true;
              }
            }
          }

          // Process incoming messages (for two-way communication)
          if (value.messages) {
            for (const message of value.messages) {
              console.warn(
                `Incoming message from ${message.from}: ${
                  message.text?.body || message.type
                }`,
              );

              // Store the inbound message in `communication_logs` (the table
              // for provider messages with a recipient_contact/provider_message_id
              // and a NULLABLE recipient_id). `notifications` is the wrong table
              // here: its recipient_id is a NOT-NULL FK to public_users, but an
              // inbound message arrives from an arbitrary external phone that has
              // no user identity. R32-07.
              const tenantId = await findTenantByPhoneNumberId(
                supabase,
                value.metadata.phone_number_id,
              );
              if (tenantId === null) {
                // No tenant matched this WhatsApp business number. tenant_id is
                // NOT NULL, so we cannot persist an unattributed row here. Flag
                // for a 5xx so Meta redelivers instead of the message being
                // silently dropped, and log loudly for reconciliation. R32-07.
                console.warn(
                  `[WhatsApp Webhook] Inbound message ${message.id} from ` +
                    `${message.from} has no matching tenant for phone_number_id ` +
                    `${value.metadata.phone_number_id} (display ` +
                    `${value.metadata.display_phone_number}); NOT persisting ` +
                    `(tenant_id is NOT NULL) — signaling retry`,
                );
                webhookPersistFailed = true;
                continue;
              }
              // R63/R97: dedup on the WhatsApp wamid. Keep the checked lookup
              // for rows written before deterministic ids were introduced; a
              // lookup error must fail closed so Meta retries. The insert also
              // supplies a tenant+wamid-derived UUID primary key, making the
              // concurrent claim atomic without a new migration. PostgreSQL
              // 23505 is the losing replay; every other write error triggers 503.
              const lookup = await supabase
                .from("communication_logs")
                .select("id")
                .eq("tenant_id", tenantId)
                .eq("provider_message_id", message.id)
                .limit(1)
                .maybeSingle();
              const lookupDisposition = classifyInboundLookup(lookup);
              if (lookupDisposition === "replay") {
                continue; // already stored on a prior delivery — idempotent skip
              }
              if (lookupDisposition === "retry") {
                console.error(
                  "Failed to check incoming message:",
                  lookup.error,
                );
                webhookPersistFailed = true;
                continue;
              }
              const { error } = await supabase.from("communication_logs")
                .insert(
                  await buildIncomingLogRow(
                    tenantId,
                    message.from,
                    message.text?.body || `[${message.type} message]`,
                    message.id,
                    message.type,
                  ),
                );

              if (classifyInboundInsert(error) === "retry") {
                console.error("Failed to store incoming message:", error);
                webhookPersistFailed = true;
              }
            }
          }
        }
      }

      // If any status or inbound message could not be persisted, return a 5xx
      // so Meta redelivers instead of treating lost state as acknowledged.
      if (webhookPersistFailed) {
        return new Response(
          JSON.stringify({
            error: "One or more webhook updates could not be persisted",
          }),
          { status: 503, headers: JSON_HEADERS },
        );
      }

      return new Response(JSON.stringify({ success: true }), {
        status: 200,
        headers: JSON_HEADERS,
      });
    }

    return new Response("Method not allowed", {
      status: 405,
      headers: JSON_HEADERS,
    });
  } catch (error) {
    console.error("Webhook error:", error);
    return new Response(JSON.stringify({ error: "Internal server error" }), {
      status: 500,
      headers: JSON_HEADERS,
    });
  }
});

/** Reduce a value to bare digits so formatting variants (spaces, dashes, a
 * leading '+') compare equal. Used only for the legacy JSONB fallback. */
function normalizePhone(phone: unknown): string {
  return typeof phone === "string" ? phone.replace(/\D/g, "") : "";
}

/**
 * Find the owning tenant for an inbound WhatsApp message by Meta's
 * `phone_number_id` — the opaque business-number id echoed in
 * `value.metadata.phone_number_id`.
 *
 * The authoritative source is the `whatsapp_settings` table: both the backend
 * (settings-comms.service) and the `store-integration-credentials` edge
 * function persist a tenant's `phone_number_id` there. This is the exact key
 * Meta sends, so it is the primary (indexed, exact) match. Keying off
 * `tenants.settings.whatsapp.phone_number` — as the previous code did — matched
 * a field NO writer ever sets, so every inbound message failed to resolve a
 * tenant and triggered a 503 redelivery storm.
 */
async function findTenantByPhoneNumberId(
  supabase: SupabaseClient,
  phoneNumberId: string,
): Promise<string | null> {
  if (!phoneNumberId) return null;

  // Primary: the table both sides actually write.
  const primary = await supabase
    .from("whatsapp_settings")
    .select("tenant_id")
    .eq("phone_number_id", phoneNumberId)
    .eq("is_active", true)
    .maybeSingle();
  if (primary.data?.tenant_id) return primary.data.tenant_id;

  // Secondary fallback: some tenants held the id in the legacy
  // tenants.settings.whatsapp.phone_number_id JSONB path (still read by
  // send-whatsapp). Compare normalized digits so formatting variants resolve.
  const target = normalizePhone(phoneNumberId);
  if (target) {
    const { data: candidates } = await supabase
      .from("tenants")
      .select("id, settings")
      .contains("settings", { whatsapp: {} });
    for (const t of candidates ?? []) {
      const stored = normalizePhone(
        (t.settings as { whatsapp?: { phone_number_id?: unknown } })?.whatsapp
          ?.phone_number_id,
      );
      if (stored && stored === target) return t.id;
    }
  }

  console.warn(
    `[WhatsApp Webhook] No tenant found for phone_number_id: ${phoneNumberId}`,
  );
  return null;
}
