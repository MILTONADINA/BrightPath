import type { TransactionalMailResult } from '../transactional-mail/transactional-mail.service';

/**
 * Stable provider-neutral notification errors for invitation create/resend
 * responses. The wire values predate the transactional-mail operation and are
 * unchanged so portal and Flutter clients keep their copy.
 */
export function deliveryError(
  delivery: TransactionalMailResult,
): string | null {
  if (delivery === 'SENT') return null;
  return delivery === 'DISABLED'
    ? 'EMAIL_NOT_CONFIGURED'
    : 'EMAIL_DELIVERY_FAILED';
}
