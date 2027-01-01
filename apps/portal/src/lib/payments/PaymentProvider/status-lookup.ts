import { getPaymentStatus } from '@/lib/api/payment-status';
import { InitiationError, VerificationError } from '../errors';
import type { PaymentStatusResponse } from '../types';

const STORED: Readonly<Record<string, PaymentStatusResponse['status']>> = {
  pending: 'pending',
  completed: 'success',
  failed: 'failed',
  cancelled: 'cancelled',
};

const UNKNOWN = 'Payment status is not available. The payment outcome is unknown; do not initiate another charge.';

/**
 * The stored status of the payment the initiation identity names. Anything
 * unread or unrecognised stays unknown: never failed, never paid.
 */
export async function lookupPaymentStatus(reference: string, provider: string): Promise<PaymentStatusResponse> {
  const unknown = () => new VerificationError(UNKNOWN, provider, 'PAYMENT_STATUS_NOT_AVAILABLE');
  let stored: string;
  try {
    stored = (await getPaymentStatus(reference)).status;
  } catch {
    throw unknown();
  }
  const status = STORED[stored];
  if (!status) throw unknown();
  return { status, transactionId: reference };
}

/** The identity the server issued; one is never invented. */
export function initiationIdentity(value: unknown, provider: string): string {
  if (typeof value === 'string' && value !== '') return value;
  throw new InitiationError(
    'The payment reference was not returned. The outcome is unknown; do not initiate another charge.',
    provider,
  );
}
