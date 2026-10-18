// Pure helpers for process-notifications (R31-02).
//
// Extracted so the column-contract mapping and required-field gating can be
// unit-tested WITHOUT booting the `serve()` handler in index.ts.
//
// DATA CONTRACT: the `notifications` table (backend/prisma/schema.prisma model
// `notifications`; canonical writer notification-delivery.service.ts) has:
//   recipient_id (UUID, NOT NULL, FK -> public_users.id)
//   subject      (NOT NULL)
//   body         (NOT NULL)
//   type         (NOT NULL)
//   tenant_id, channel, status, metadata (nullable / defaulted)
// There is NO user_id / title / message / data / is_read column. The inbound
// notification payload uses `title`/`message`/`data`, so we map them across.

export interface InboundNotification {
  type?: string;
  recipient_id?: string;
  tenant_id?: string | null;
  channel?: string | null;
  title?: string | null;
  message?: string | null;
  data?: Record<string, unknown> | null;
  [key: string]: unknown;
}

export interface NotificationRow {
  recipient_id: string;
  tenant_id: string | null;
  subject: string;
  body: string;
  type: string;
  channel: string;
  metadata: Record<string, unknown>;
}

export interface ReplaySafeNotificationRow extends NotificationRow {
  id: string;
}

const NOTIFICATION_ROW_ID_DOMAIN = "brightpath:process-notifications:v1";

/**
 * Returns the missing required-field name, or null when the payload satisfies
 * the NOT-NULL/FK columns (recipient_id, type, title->subject, message->body).
 */
export function missingRequiredField(n: InboundNotification): string | null {
  if (!n.recipient_id) return "recipient_id";
  if (!n.type) return "type";
  if (n.title == null) return "title";
  if (n.message == null) return "message";
  return null;
}

/**
 * Maps an inbound notification onto the canonical `notifications` row shape.
 * Call only after `missingRequiredField` returns null.
 */
export function buildNotificationRow(n: InboundNotification): NotificationRow {
  return {
    recipient_id: n.recipient_id as string,
    tenant_id: n.tenant_id ?? null,
    subject: n.title as string,
    body: n.message as string,
    type: n.type as string,
    channel: n.channel ?? "in_app",
    metadata: n.data ?? {},
  };
}

/**
 * Bind a notification row to the signed request claim and its stable batch
 * position. Retrying an ambiguous PostgREST response must address the same PK,
 * not create another row with a fresh database-generated UUID.
 */
export async function notificationReplayRowId(
  replayKey: string,
  index: number,
): Promise<string> {
  const input = new TextEncoder().encode(
    `${NOTIFICATION_ROW_ID_DOMAIN}\0${replayKey}\0${index}`,
  );
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", input));
  const bytes = digest.slice(0, 16);
  // RFC 9562 UUIDv8 (application-defined payload) + RFC variant bits.
  bytes[6] = (bytes[6] & 0x0f) | 0x80;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(
    bytes,
    (byte) => byte.toString(16).padStart(2, "0"),
  ).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${
    hex.slice(16, 20)
  }-${hex.slice(20)}`;
}

export async function buildReplaySafeNotificationRow(
  notification: InboundNotification,
  replayKey: string,
  index: number,
): Promise<ReplaySafeNotificationRow> {
  return {
    id: await notificationReplayRowId(replayKey, index),
    ...buildNotificationRow(notification),
  };
}
