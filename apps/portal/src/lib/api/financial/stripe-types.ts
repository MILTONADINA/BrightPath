export interface StripePaymentIntentResult {
  clientSecret: string;
  paymentIntentId: string;
  publishableKey: string;
  /**
   * The pending `payments` row the backend created for this intent. Track
   * status with THIS — `GET /finance/payments/:id` is behind a ParseUUIDPipe
   * and 400s on a Stripe `pi_…` id.
   */
  paymentId?: string;
  /**
   * ISO-4217 unit the intent was raised in — the INVOICE's currency, resolved
   * server-side. Label the confirmation UI with this, never with a literal:
   * the card form used to print "KES" on every charge.
   */
  currency?: string;
}
