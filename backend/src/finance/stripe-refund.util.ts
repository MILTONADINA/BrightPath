import { toStripeMinorUnit } from './finance-gateway-invoice.helper';
import { DEFAULT_CURRENCY } from './currency-default';

/** A payment whose money has already been reversed must never be re-refunded. */
export function refundStatusIsReversed(
  status: string | null | undefined,
): boolean {
  return status === 'refunded' || status === 'cancelled';
}

/**
 * Build the Stripe `/v1/refunds` request body + a stable Idempotency-Key.
 *
 * Stripe holds the key for 24h and returns the ORIGINAL refund for any repeat
 * carrying the same key rather than issuing a second one — so a double-clicked,
 * retried, or concurrent refund cannot move money twice. The money-movement
 * guard therefore lives at Stripe; the local ledger CAS (applyRefundToLedger)
 * only prevents a double reversal AFTER the money has already moved. The key is
 * scoped by payment id + refunded minor-amount ('full' when unspecified) so an
 * identical repeat dedupes while a genuinely different partial amount proceeds.
 */
export function buildStripeRefundRequest(
  paymentId: string,
  intentId: string,
  amount: number | null | undefined,
  currency: string | null | undefined,
): { body: string; idempotencyKey: string } {
  const params = new URLSearchParams({ payment_intent: intentId });
  let amountKeyPart = 'full';
  if (amount != null) {
    const minor = toStripeMinorUnit(amount, currency ?? DEFAULT_CURRENCY);
    params.set('amount', String(minor));
    amountKeyPart = String(minor);
  }
  return {
    body: params.toString(),
    idempotencyKey: `refund_${paymentId}_${amountKeyPart}`,
  };
}
