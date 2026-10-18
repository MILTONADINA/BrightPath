const PROVIDER_REFUND_METHODS = new Set([
  'stripe',
  'mpesa',
  'm-pesa',
  'airtel',
  'airtel_money',
  'mtn',
  'mtn_momo',
  'mobile_money',
  'card',
]);

export function isProviderRefundMethod(method: string | null | undefined) {
  return PROVIDER_REFUND_METHODS.has((method ?? '').trim().toLowerCase());
}
