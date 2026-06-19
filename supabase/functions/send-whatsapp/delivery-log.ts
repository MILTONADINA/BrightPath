// Pure helper for send-whatsapp delivery tracking (R32-06).
//
// The PRE-FIX code inserted WhatsApp delivery-tracking rows into the
// `notifications` table using { user_id, title, message, external_message_id,
// delivery_status, recipient_contact } — NONE of which are columns on
// `notifications` (its real NOT-NULL columns are recipient_id / subject / body),
// so every insert failed and every downstream .update().eq("id", notification.id)
// was a no-op against a null id.
//
// Delivery tracking actually belongs in `communication_logs`
// (supabase/migrations/20260117000000_baseline.sql:1217), whose columns ARE
// built for this: tenant_id, type, recipient_type (NOT NULL),
// recipient_contact (NOT NULL), subject, message (NOT NULL), status,
// provider, provider_message_id, error_message, metadata.
//
// Extracted so the column-contract mapping can be unit-tested without booting
// the serve() handler or hitting the WhatsApp Cloud API.

export interface WhatsAppLogRow {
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
 * Builds the canonical `communication_logs` row for an outbound WhatsApp
 * message. `body` is the message text (or a template marker), `phone` is the
 * formatted recipient phone, `externalMessageId` is our generated tracking id.
 */
export function buildWhatsAppLogRow(
  tenantId: string,
  userId: string,
  phone: string,
  body: string,
  externalMessageId: string,
): WhatsAppLogRow {
  return {
    tenant_id: tenantId,
    type: "whatsapp",
    recipient_type: "contact",
    recipient_contact: phone,
    subject: "WhatsApp Message",
    message: body,
    status: "pending",
    provider: "whatsapp",
    provider_message_id: externalMessageId,
    metadata: { sender_user_id: userId },
  };
}
