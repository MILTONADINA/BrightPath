/**
 * Canonical payment_method aliases for mobile-money providers. Every surface
 * that maps a stored payment_method to a provider (cleanup batch, provider
 * status query, credential rotation guard) must use these sets so they cannot
 * drift apart. 'mtn_momo' is written by POST /finance/payments.
 */
export const MTN_PAYMENT_METHODS: readonly string[] = [
  'mtn',
  'mtn_momo',
  'mtn_mobile_money',
];

export const AIRTEL_PAYMENT_METHODS: readonly string[] = [
  'airtel',
  'airtel_money',
];

export function isMtnPaymentMethod(method: string): boolean {
  return MTN_PAYMENT_METHODS.includes(method);
}

export function isAirtelPaymentMethod(method: string): boolean {
  return AIRTEL_PAYMENT_METHODS.includes(method);
}
