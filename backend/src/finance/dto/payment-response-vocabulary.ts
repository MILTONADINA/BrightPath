/** Durable values written to the school-fee `payments` ledger. */
export const PAYMENT_RESPONSE_STATUSES = [
  'pending',
  'completed',
  'failed',
  'cancelled',
  'refunded',
  'verified',
  'disputed',
  'rejected',
  'flagged',
] as const;

export const PAYMENT_RESPONSE_METHODS = [
  'mpesa',
  'bank_transfer',
  'cash',
  'cheque',
  'card',
  'mobile_money',
  'airtel_money',
  'mtn_momo',
  'mtn_mobile_money',
  'orange_money',
  'tigopesa',
  'stripe',
  'online',
  'manual_installment',
  'airtel',
  'mtn',
] as const;

export const REFUND_RESPONSE_STATUSES = [
  'pending',
  'approved',
  'processed',
  'rejected',
] as const;
