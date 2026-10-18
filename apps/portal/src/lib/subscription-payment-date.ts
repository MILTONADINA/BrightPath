export interface SubscriptionPaymentTimestamps {
  processed_at?: string | null;
  created_at?: string | null;
}

/** Settlement is authoritative; creation remains a compatibility fallback. */
export function subscriptionSettlementTimestamp(
  payment: SubscriptionPaymentTimestamps,
): string | null {
  return payment.processed_at ?? payment.created_at ?? null;
}
