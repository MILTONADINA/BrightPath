import { DefinitiveStripeSubscriptionRejection } from '../finance/subscription-stripe-provider.helper';
import {
  MpesaSubscriptionDefinitiveRejection,
  MpesaSubscriptionRequestNotSentError,
} from '../finance/subscription-mpesa-provider.helper';
import type {
  PlatformPaymentRecord,
  PlatformPaymentReleaseReason,
} from './platform-payment-contract';
import { PlatformPaymentError, refuse } from './platform-payment-helper';

/**
 * A day after a send with no reference, or after an M-Pesa prompt that was
 * never confirmed paid or cancelled, nothing automatic can settle it: the
 * answer names the operator action. Age alone never frees the claim.
 */
export function assertNotStranded(row: PlatformPaymentRecord, now: Date): void {
  const open =
    !row.binding ||
    (row.provider === 'mpesa' &&
      row.status !== 'paid' &&
      row.status !== 'quarantined');
  if (
    open &&
    !row.released &&
    row.dispatchedAt &&
    now.getTime() - new Date(row.dispatchedAt).getTime() >= 86400000
  )
    refuse('PLATFORM_PAYMENT_OPERATOR_ACTION_REQUIRED');
}

/** A step before the provider request failed: nothing was sent. */
export class PlatformPaymentNotSent extends PlatformPaymentError {
  constructor(cause: unknown) {
    super(
      cause instanceof PlatformPaymentError &&
        cause.code !== 'PROVIDER_OUTCOME_UNKNOWN'
        ? cause.code
        : 'PROVIDER_REQUEST_NOT_SENT',
    );
  }
}

/** Only for work that cannot have reached the provider's payment request. */
export async function beforeSend<T>(step: () => T | Promise<T>): Promise<T> {
  try {
    return await step();
  } catch (error) {
    throw new PlatformPaymentNotSent(error);
  }
}

/**
 * The closed list of failures that free a claim. Anything not listed here is
 * an unknown outcome and keeps it.
 */
export function releaseFor(
  error: unknown,
): { reason: PlatformPaymentReleaseReason; code: string } | null {
  if (error instanceof PlatformPaymentNotSent)
    return {
      reason:
        error.code === 'PLATFORM_PAYMENT_QUOTE_STALE'
          ? 'stale_quote'
          : 'not_sent',
      code: error.code,
    };
  if (error instanceof MpesaSubscriptionRequestNotSentError)
    return { reason: 'not_sent', code: 'PROVIDER_REQUEST_NOT_SENT' };
  if (
    error instanceof MpesaSubscriptionDefinitiveRejection ||
    error instanceof DefinitiveStripeSubscriptionRejection
  )
    return { reason: 'rejected', code: 'PROVIDER_REQUEST_REJECTED' };
  return null;
}
