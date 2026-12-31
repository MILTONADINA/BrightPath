import { canonicalLmsId } from '../lms-canonical-id';
import type { DecisionInput } from './access-governance';
import type { AccommodationDecisionInput } from './accommodation-grant.service';
import { canonicalGuardianTarget } from './guardian-context';
import type { GuardianDecisionInput } from './guardian-grant.service';

/**
 * One form of each decision input. A draft and the decision that relies on it
 * go through the same function, so their digests can be compared.
 */
export const canonicalDecision = <T extends DecisionInput>(typed: T) => ({
  ...typed,
  requestedBy: canonicalLmsId(typed.requestedBy),
});
export const canonicalGuardianDecision = (typed: GuardianDecisionInput) => ({
  ...canonicalDecision(typed),
  target: canonicalGuardianTarget(typed.target),
});
export const canonicalAccommodationDecision = (
  typed: AccommodationDecisionInput,
) => ({
  ...canonicalDecision(typed),
  target: {
    ...typed.target,
    studentId: canonicalLmsId(typed.target.studentId),
  },
});
