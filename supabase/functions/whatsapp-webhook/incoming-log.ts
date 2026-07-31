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
  id: string;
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

const INBOUND_LOG_ID_DOMAIN = "brightpath:whatsapp-inbound:v1";

/**
 * Derive a collision-resistant UUIDv8 from the tenant and Meta message id.
 * Explicitly inserting this as the communication_logs primary key turns the
 * existing PK constraint into the atomic deduplication claim: concurrent
 * deliveries race on one id, and the loser receives PostgreSQL 23505.
 */
async function deterministicIncomingLogId(
  tenantId: string,
  messageId: string,
): Promise<string> {
  const input = new TextEncoder().encode(
    `${INBOUND_LOG_ID_DOMAIN}\0${tenantId}\0${messageId}`,
  );
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", input));
  const bytes = digest.slice(0, 16);

  // RFC 9562 UUIDv8 (application-defined payload) + RFC variant bits.
  bytes[6] = (bytes[6] & 0x0f) | 0x80;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;

  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0"))
    .join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${
    hex.slice(16, 20)
  }-${hex.slice(20)}`;
}

/**
 * Builds the canonical `communication_logs` row for an inbound WhatsApp
 * message. `tenantId` is the resolved (non-null) owning tenant, `fromPhone` the
 * sender's number, `body` the message text (or a type marker), `messageId` the
 * WhatsApp message id, `messageType` the WhatsApp payload type (text/image/…).
 */
export async function buildIncomingLogRow(
  tenantId: string,
  fromPhone: string,
  body: string,
  messageId: string,
  messageType: string,
): Promise<IncomingLogRow> {
  return {
    id: await deterministicIncomingLogId(tenantId, messageId),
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
