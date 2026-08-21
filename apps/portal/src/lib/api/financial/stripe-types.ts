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
}
