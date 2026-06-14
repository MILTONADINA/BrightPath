// Pure helper for the Airtel-webhook payment-received notification (R32-03/05).
//
// Extracted so the canonical column-contract mapping can be unit-tested
// WITHOUT booting the serve() handler (which would require a live DB).
//
// DATA CONTRACT — the `notifications` table (backend/prisma/schema.prisma model
// `notifications`) has:
//   recipient_id (UUID, NOT NULL, FK -> public_users.id)
//   subject      (NOT NULL)
//   body         (NOT NULL)
//   type         (NOT NULL)
//   tenant_id, channel, metadata (nullable / defaulted)
// There is NO title / message / user_id column. The PRE-FIX insert used
//   { recipient_id: pendingPayment.student_id, title, message }
// which (1) wrote a students.id RECORD PK into a public_users(id) FK,
// (2) targeted non-existent columns, and (3) omitted the NOT-NULL subject/body.
// The correct recipient is the paying student's USER identity == students.profile_id.

export interface PaymentNotificationRow {
  recipient_id: string;
  tenant_id: string | null;
  subject: string;
  body: string;
  type: string;
  channel: string;
  metadata: Record<string, unknown>;
}

/**
 * Builds the canonical `notifications` row for an Airtel mobile-money fee
 * payment. `profileId` MUST be the student's profile_id (== public_users.id),
 * never a students.id record PK.
 */
export function buildAirtelPaymentNotification(
  profileId: string,
  tenantId: string | null,
  amount: number,
  paymentId: string,
): PaymentNotificationRow {
  return {
    recipient_id: profileId,
    tenant_id: tenantId,
    subject: "Payment Received",
    body: `Airtel Money payment of ${amount} received successfully.`,
    type: "payment",
    channel: "in_app",
    metadata: { payment_id: paymentId, provider: "airtel" },
  };
}
