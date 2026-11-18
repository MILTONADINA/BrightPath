import { createHash } from 'crypto';
import { exactStripeChargeAmount } from './stripe-currency-amount.helper';
import { requireExplicitCurrency } from './currency-default';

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
 * scoped by payment id + a client-minted logical operation id. The same
 * operation keeps one key across transport retries, while two deliberate
 * equal-amount partial refunds remain distinct operations. Hash the untrusted
 * client value to keep the Stripe header bounded and opaque.
 */
export function buildStripeRefundRequest(
  paymentId: string,
  intentId: string,
  amount: string | number | { toString(): string } | null | undefined,
  currency: string | null | undefined,
  operationId: string,
): { body: string; idempotencyKey: string } | null {
  const params = new URLSearchParams({ payment_intent: intentId });
  if (amount != null) {
    const exact = exactStripeChargeAmount(
      amount,
      requireExplicitCurrency(currency, 'payment'),
    );
    if (!exact) return null;
    params.set('amount', String(exact.minorUnit));
  }
  const operationDigest = createHash('sha256')
    .update(operationId)
    .digest('hex');
  return {
    body: params.toString(),
    idempotencyKey: `refund_${paymentId}_${operationDigest}`,
  };
}
