import { BadRequestException } from '@nestjs/common';

const REFUND_OPERATION_KEY = /^refund:([0-9a-f-]{36}):([A-Za-z0-9_-]{8,128})$/i;

/** Require a payment-bound key so retries cannot repeat a manual refund. */
export function requireRefundIdempotencyKey(
  paymentId: string,
  value: string | undefined,
): string {
  const match =
    typeof value === 'string' ? REFUND_OPERATION_KEY.exec(value) : null;
  if (!match || match[1].toLowerCase() !== paymentId.toLowerCase()) {
    throw new BadRequestException('A valid refund idempotency key is required');
  }
  return match[0];
}
