import { NotFoundException } from '@nestjs/common';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';

/**
 * FR-005 / FR-007: an assignment on the versioned model keeps its attempts, receipts,
 * lateness facts and consequences in their own immutable tables. The legacy single-row
 * submission path (one overwritable assignment_submissions row carrying score, grader and
 * feedback) must never serve it, so these fences refuse before any write.
 */
export const isModelAssignmentRow = (row: {
  anchor_kind?: string | null;
}): boolean => row.anchor_kind != null && row.anchor_kind !== 'legacy';

/** The legacy submit path cannot overwrite a versioned attempt: the row is not found. */
export function assertLegacySubmitPath(row: {
  anchor_kind?: string | null;
}): void {
  if (isModelAssignmentRow(row)) {
    throw new NotFoundException('Assignment not found');
  }
}

/** A score, grader or penalty is never written onto a submission row of a model assignment. */
export function assertLegacyGradePath(row: {
  anchor_kind?: string | null;
}): void {
  if (isModelAssignmentRow(row)) {
    throw new DomainException(
      ErrorCode.SUBMISSION_RESULT_COLUMNS_FORBIDDEN,
      'Results and late-work consequences are recorded in their own authorized records, never on the submission.',
    );
  }
}
