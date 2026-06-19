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
