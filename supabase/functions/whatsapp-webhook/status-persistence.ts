export type WhatsAppDeliveryStatus = "sent" | "delivered" | "read" | "failed";

export interface WhatsAppStatusEvent {
  id: string;
  status: WhatsAppDeliveryStatus;
  timestamp: string;
  errors?: Array<{ message?: string }>;
}

export type WhatsAppStatusDisposition =
  | "applied"
  | "stale"
  | "no_match"
  | "retry";

type MappingRecovery = "mapped" | "none" | "retry";

const STATUS_RANK: Record<Exclude<WhatsAppDeliveryStatus, "failed">, number> = {
  sent: 1,
  delivered: 2,
  read: 3,
};

/** `failed` is terminal; ordinary delivery states may only move forward. */
export function shouldAdvanceWhatsAppStatus(
  current: string,
  incoming: WhatsAppDeliveryStatus,
): boolean {
  if (current === "failed") return false;
  if (incoming === "failed") return true;
  return (STATUS_RANK[incoming] ?? 0) >
    (STATUS_RANK[current as keyof typeof STATUS_RANK] ?? 0);
}

function eventInstant(timestamp: string): string | null {
  const millis = Number(timestamp) * 1000;
  return Number.isFinite(millis) && millis >= 0
    ? new Date(millis).toISOString()
    : null;
}

/**
 * Apply one provider status with a read/compare/CAS loop. The conditional
 * update prevents a delayed or concurrent callback from overwriting a newer
 * delivery state, and never clears delivered_at/error_message with NULL.
 */
export async function applyWhatsAppStatus(
  // deno-lint-ignore no-explicit-any
  client: any,
  event: WhatsAppStatusEvent,
): Promise<WhatsAppStatusDisposition> {
  for (let attempt = 0; attempt < 3; attempt++) {
    const lookup = await client
      .from("communication_logs")
      .select("id, status")
      .eq("provider_message_id", event.id)
      .limit(2);
    if (lookup.error) return "retry";
    const rows = Array.isArray(lookup.data) ? lookup.data : [];
    if (rows.length === 0) return "no_match";
    if (rows.length !== 1) return "retry";

    const row = rows[0] as { id?: unknown; status?: unknown };
    if (typeof row.id !== "string" || typeof row.status !== "string") {
      return "retry";
    }
    if (!shouldAdvanceWhatsAppStatus(row.status, event.status)) return "stale";

    const values: Record<string, unknown> = { status: event.status };
    const instant = eventInstant(event.timestamp);
    if ((event.status === "delivered" || event.status === "read") && instant) {
      values.delivered_at = instant;
    }
    const errorMessage = event.errors?.[0]?.message;
    if (typeof errorMessage === "string" && errorMessage.length > 0) {
      values.error_message = errorMessage;
    }

    const write = await client
      .from("communication_logs")
      .update(values)
      .eq("id", row.id)
      .eq("status", row.status)
      .select("id");
    if (write.error) return "retry";
    if (
      Array.isArray(write.data) && write.data.length === 1 &&
      write.data[0]?.id === row.id
    ) {
      return "applied";
    }
    // The CAS lost to another callback. Re-read and classify the new winner.
  }
  return "retry";
}

async function recoverQueuedWhatsAppMapping(
  // deno-lint-ignore no-explicit-any
  client: any,
  providerMessageId: string,
): Promise<MappingRecovery> {
  const pending = await client
    .from("webhook_logs")
    .select("id, tenant_id, payload")
    .eq("provider", "whatsapp")
    .eq("event_type", "provider_message_mapping_pending")
    .eq("event_id", `mapping:${providerMessageId}`)
    .eq("status", "pending")
    .maybeSingle();
  if (pending.error) return "retry";
  if (!pending.data) return "none";

  const row = pending.data as {
    id?: unknown;
    tenant_id?: unknown;
    payload?: { communication_log_id?: unknown; sent_at?: unknown };
  };
  const logId = row.payload?.communication_log_id;
  const tenantId = row.tenant_id;
  if (
    typeof row.id !== "string" || typeof logId !== "string" ||
    typeof tenantId !== "string"
  ) {
    return "retry";
  }
  const values: Record<string, unknown> = {
    provider_message_id: providerMessageId,
    status: "sent",
  };
  if (typeof row.payload?.sent_at === "string") {
    values.sent_at = row.payload.sent_at;
  }
  const mapping = await client
    .from("communication_logs")
    .update(values)
    .eq("id", logId)
    .eq("tenant_id", tenantId)
    .eq("provider", "whatsapp")
    .select("id");
  if (
    mapping.error || !Array.isArray(mapping.data) ||
    mapping.data.length !== 1 || mapping.data[0]?.id !== logId
  ) {
    return "retry";
  }
  const completed = await client
    .from("webhook_logs")
    .update({ status: "processed", processed_at: new Date().toISOString() })
    .eq("id", row.id)
    .eq("status", "pending")
    .select("id");
  return !completed.error && Array.isArray(completed.data) &&
      completed.data.length === 1 && completed.data[0]?.id === row.id
    ? "mapped"
    : "retry";
}

/** Apply a status, first repairing a durable accepted-send mapping if needed. */
export async function applyWhatsAppStatusWithRecovery(
  // deno-lint-ignore no-explicit-any
  client: any,
  event: WhatsAppStatusEvent,
): Promise<WhatsAppStatusDisposition> {
  const first = await applyWhatsAppStatus(client, event);
  if (first !== "no_match") return first;
  const recovery = await recoverQueuedWhatsAppMapping(client, event.id);
  if (recovery === "none") return "no_match";
  if (recovery === "retry") return "retry";
  return await applyWhatsAppStatus(client, event);
}

function errorCode(error: unknown): string {
  return error && typeof error === "object" && "code" in error
    ? String((error as { code: unknown }).code)
    : "";
}

/** Persist an untracked callback for reconciliation before acknowledging it. */
export async function recordUnmatchedWhatsAppStatus(
  // deno-lint-ignore no-explicit-any
  client: any,
  event: WhatsAppStatusEvent,
): Promise<boolean> {
  const { error } = await client.from("webhook_logs").insert({
    tenant_id: null,
    provider: "whatsapp",
    event_type: "delivery_status_unmatched",
    event_id: `delivery-status:${event.id}`,
    payload: event,
    status: "unmatched",
    error_message: "No communication_logs row matched this WhatsApp status",
  });
  return !error || errorCode(error) === "23505";
}
