import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';

/**
 * Reviewer separation for aid (FR-014, FR-017): the applicant, any reviewer
 * with a declared conflict and any listed prior decider are excluded.
 */
export function assertReviewerNotConflicted(
  reviewerId: string,
  application: { submitted_by: string; conflicted_reviewer_ids: unknown },
  alsoExcluded: readonly string[] = [],
): void {
  const conflicted = Array.isArray(application.conflicted_reviewer_ids)
    ? (application.conflicted_reviewer_ids as unknown[]).filter(
        (v): v is string => typeof v === 'string',
      )
    : [];
  if (
    reviewerId === application.submitted_by ||
    conflicted.includes(reviewerId) ||
    alsoExcluded.includes(reviewerId)
  ) {
    throw new DomainException(
      ErrorCode.AID_REVIEWER_CONFLICT,
      'This reviewer is excluded from this case',
    );
  }
}
