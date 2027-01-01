/**
 * Feature 93 H-5 (PROVISIONAL): the signed roster duties of the platform
 * payment operator routes. Each is a duty of its own; holding one confers no
 * other, and none is a grant without a live platform-operator grant.
 */
export const PLATFORM_PAYMENT_OPERATOR_DUTIES = [
  'platform.payment.review',
  'platform.payment.exit.draft',
  'platform.payment.exit.approve',
] as const;

export type PlatformPaymentOperatorDuty =
  (typeof PLATFORM_PAYMENT_OPERATOR_DUTIES)[number];
