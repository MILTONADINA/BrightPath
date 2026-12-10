import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { EmailResult } from '../communication/email/email.service';

/** Provider acceptance is not delivery confirmation (ADR-007 amendment 3). */
export type InvitationDeliveryOutcome = 'sent' | 'failed' | 'indeterminate';

export function invitationDeliveryOutcome(
  result: EmailResult,
): InvitationDeliveryOutcome {
  if (result.effectState === 'INDETERMINATE') return 'indeterminate';
  if (result.effectState === 'FAILED' || result.effectState === 'RESERVED')
    return 'failed';
  return result.success ? 'sent' : 'failed';
}

export function invitationDeliveryIndeterminate(): DomainException {
  return new DomainException(
    ErrorCode.IDEMPOTENCY_EFFECT_INDETERMINATE,
    'Invitation delivery has not been confirmed. Do not issue a new intent.',
  );
}
