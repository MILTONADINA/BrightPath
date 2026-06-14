// Pure helper for the whatsapp-webhook incoming-message store (R32-07).
//
// The PRE-FIX code inserted inbound WhatsApp messages into the `notifications`
// table using { title, message, external_message_id, recipient_contact,
// delivery_status } and OMITTED the NOT-NULL `recipient_id` — none of those
// columns exist on `notifications` (real NOT-NULL columns: recipient_id /
// subject / body), so every inbound message silently failed to persist.
//
// An inbound message arrives from an arbitrary external phone number that has
// no public_users identity, so `notifications` (recipient_id is a NOT-NULL FK
// to public_users) is the WRONG table. Inbound provider messages belong in
// `communication_logs` (supabase/migrations/20260117000000_baseline.sql:1217),
// whose columns fit: tenant_id (nullable), type, recipient_type (NOT NULL),
// recipient_id (nullable), recipient_contact (NOT NULL — the sender phone),
// message (NOT NULL), status, provider, provider_message_id, metadata.

export interface IncomingLogRow {
  tenant_id: string | null;
  type: string;
  recipient_type: string;
  recipient_contact: string;
  subject: string;
  message: string;
  status: string;
  provider: string;
  provider_message_id: string;
  metadata: Record<string, unknown>;
}

/**
 * Builds the canonical `communication_logs` row for an inbound WhatsApp
 * message. `fromPhone` is the sender's number, `body` the message text (or a
 * type marker), `messageId` the WhatsApp message id, `messageType` the WhatsApp
 * payload type (text/image/…).
 */
export function buildIncomingLogRow(
  tenantId: string | null,
  fromPhone: string,
  body: string,
  messageId: string,
  messageType: string,
): IncomingLogRow {
  return {
    tenant_id: tenantId,
    type: "whatsapp_incoming",
    recipient_type: "inbound",
    recipient_contact: fromPhone,
    subject: "Incoming WhatsApp Message",
    message: body,
    status: "delivered",
    provider: "whatsapp",
    provider_message_id: messageId,
    metadata: { from: fromPhone, message_type: messageType },
  };
}
