import { BadRequestException } from '@nestjs/common';

const OPERATION_KEY =
  /^subscription-invoice:([0-9a-f-]{36}):([A-Za-z0-9_-]{8,128})$/i;

/** Require one stable operation key for retries and a new key for each resend. */
export function requireSubscriptionInvoiceResendKey(
  invoiceId: string,
  value: string | undefined,
): string {
  const match = typeof value === 'string' ? OPERATION_KEY.exec(value) : null;
  if (!match || match[1].toLowerCase() !== invoiceId.toLowerCase()) {
    throw new BadRequestException(
      'A valid invoice resend idempotency key is required',
    );
  }
  return match[0];
}
