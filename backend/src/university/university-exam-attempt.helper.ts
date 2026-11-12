import { ConflictException } from '@nestjs/common';

/**
 * FR-006 attempt policy. A supplementary, retake or deferred attempt is an
 * additional attempt on an approved registration. Which authority may grant
 * one is a school-policy decision that is not yet modelled (open question),
 * so the only gate here is the registration state. Corrected attempts are not
 * defined by the spec and are not offered.
 */
export const ATTEMPT_KINDS = ['supplementary', 'retake', 'deferred'] as const;
export type AttemptKind = (typeof ATTEMPT_KINDS)[number];

export function assertAttemptAllowed(
  registrationStatus: string,
  kind: AttemptKind,
): void {
  if (registrationStatus !== 'approved') {
    throw new ConflictException(
      `A ${kind} attempt needs an approved registration`,
    );
  }
}
