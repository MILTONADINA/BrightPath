/**
 * Mobile-money initiation envelope.
 *
 * Extracted from types.ts to keep it under the 300-line portal cap.
 */
export interface MobileMoneyPaymentResult {
  success: boolean;
  transaction_id?: string;
  /** The pending `payments` row id; the status cards key on it. */
  paymentId?: string;
  /** Domain failure reason. There is no `error` member. */
  error_message?: string;
  status: 'pending' | 'completed' | 'failed';
}
