/**
 * The shape GET-less POST /finance/stripe/create-intent returns.
 *
 * Extracted from FinanceGatewayStripeService to keep that service under the
 * 200-line cap (Q-10) — the doc comments here are the contract, and they belong
 * with the type rather than inside the method that happens to build it.
 */
export interface StripeIntentResult {
  clientSecret: string;
  paymentIntentId: string;
  publishableKey?: string;
  /**
   * OUR `payments` row id for the pending charge. The portal tracks status
   * with this, not with the Stripe `pi_…` intent id — GET /finance/payments/:id
   * is behind a ParseUUIDPipe. Absent only on the no-op paths.
   */
  paymentId?: string;
  /**
   * The ISO-4217 unit the intent was raised in — the INVOICE's currency
   * (`resolveChargeContext`), never a client hint. The card-confirmation UI
   * labels the amount with this; it used to hardcode "KES" and so mislabelled
   * every non-KES charge. Upper-cased for display; Stripe itself takes the
   * lower-cased form. Absent on the no-op paths, where no intent exists.
   */
  currency?: string;
}
