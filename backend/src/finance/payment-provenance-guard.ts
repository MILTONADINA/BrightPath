import { ConflictException } from '@nestjs/common';

/**
 * Payment methods whose rows carry an identity outside the local ledger.
 * Those identities are used by callbacks, provider queries, refunds, or bank
 * reconciliation; changing them on a generic PATCH would rebind an effect to
 * a different remote capture.
 */
const PROVIDER_METHODS = new Set([
  'stripe',
  'card',
  'mpesa',
  'mtn',
  'mtn_momo',
  'mtn_mobile_money',
  'airtel',
  'airtel_money',
  'mobile_money',
  'orange_money',
  'tigopesa',
  'online',
  'bank_transfer',
]);

const isProviderMethod = (value: unknown): boolean =>
  typeof value === 'string' && PROVIDER_METHODS.has(value.trim().toLowerCase());

/** Staff receipt review cannot establish or overwrite provider settlement. */
export function assertReceiptVerificationMethod(
  paymentMethod: string | null | undefined,
): void {
  if (isProviderMethod(paymentMethod)) {
    throw new ConflictException(
      'Provider payment status requires the provider reconciliation workflow',
    );
  }
}

/**
 * Generic payment PATCH may correct manual data, but cannot alter provider
 * provenance. A manual row with no external identity may receive its first
 * receipt/reference; once either side names a provider identity, both the
 * method and reference belong to the immutable capture record.
 */
export function assertPaymentProvenanceUpdate(args: {
  existingMethod: string | null | undefined;
  existingReference: string | null | undefined;
  requestedMethod?: unknown;
  requestedReference?: unknown;
}): void {
  const methodChanged =
    args.requestedMethod !== undefined &&
    args.requestedMethod !== args.existingMethod;
  const referenceChanged =
    args.requestedReference !== undefined &&
    args.requestedReference !== args.existingReference;
  if (!methodChanged && !referenceChanged) return;

  const existingIsBound =
    (typeof args.existingReference === 'string' &&
      args.existingReference.trim().length > 0) ||
    isProviderMethod(args.existingMethod);
  const requestedProvider =
    isProviderMethod(args.requestedMethod) ||
    isProviderMethod(args.existingMethod);

  if (existingIsBound || requestedProvider) {
    throw new ConflictException(
      'Provider payment method and reference are immutable; use the provider reconciliation workflow',
    );
  }
}
