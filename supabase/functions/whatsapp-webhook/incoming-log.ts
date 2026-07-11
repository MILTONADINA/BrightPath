// Pure helper for the whatsapp-webhook incoming-message store (R32-07).
//
// Inbound provider messages belong in `communication_logs`
// (supabase/migrations/20260117000000_baseline.sql:1217), NOT `notifications`
// (whose recipient_id is a NOT-NULL FK to public_users — an inbound message
// arrives from an arbitrary external phone with no user identity).
//
// Column contract on communication_logs: tenant_id (NOT NULL since
// 20260324000001_fix_nullable_tenant_ids.sql:22), type, recipient_type
// (NOT NULL), recipient_id (nullable), recipient_contact (NOT NULL — the sender
// phone), message (NOT NULL), status, provider, provider_message_id, metadata.
//
// Because tenant_id is NOT NULL, the caller MUST resolve a real tenant before
// building the row. Unmatched inbound numbers cannot be persisted here and are
// handled by the caller (a 5xx so Meta retries for later reconciliation) —
// `tenantId` is therefore a non-null string, never null.

export interface IncomingLogRow {
  tenant_id: string;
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
 * message. `tenantId` is the resolved (non-null) owning tenant, `fromPhone` the
 * sender's number, `body` the message text (or a type marker), `messageId` the
 * WhatsApp message id, `messageType` the WhatsApp payload type (text/image/…).
 */
export function buildIncomingLogRow(
  tenantId: string,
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
