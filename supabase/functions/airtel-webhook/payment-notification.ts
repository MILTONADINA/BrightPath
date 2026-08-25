import {
  type MobileMoneyNotificationPayment,
  persistMobileMoneyPaymentNotification,
} from "../_shared/mobile-money-payment-notification.ts";

// DATA CONTRACT — notifications.recipient_id references public.users(id).
// students.profile_id instead references public.profiles(id), so neither a
// students.id nor a students.profile_id is the recipient FK. Parent-facing
// payment receipts resolve guardians.user_id, whose FK is public.users(id).

export interface PaymentNotificationRow {
  recipient_id: string;
  tenant_id: string;
  subject: string;
  body: string;
  type: string;
  channel: string;
  metadata: Record<string, unknown>;
}

/**
 * Builds the canonical `notifications` row for an Airtel mobile-money fee
 * payment. `recipientId` MUST be guardians.user_id (a public.users FK), never
 * either students.id or students.profile_id.
 */
export function buildAirtelPaymentNotification(
  recipientId: string,
  tenantId: string,
  amount: string,
  currency: string,
  paymentId: string,
): PaymentNotificationRow {
  return {
    recipient_id: recipientId,
    tenant_id: tenantId,
    subject: "Payment Received",
    body:
      `Airtel Money payment of ${currency} ${amount} received successfully.`,
    type: "payment",
    channel: "in_app",
    metadata: { payment_id: paymentId, provider: "airtel", currency },
  };
}

export function persistAirtelPaymentNotification(
  client: { from(table: string): any },
  payment: MobileMoneyNotificationPayment,
) {
  return persistMobileMoneyPaymentNotification(
    client,
    "airtel",
    payment,
    buildAirtelPaymentNotification,
  );
}
