import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { ExceptionRefusal } from '../common/graph-tertiary-attendance-decisions-policy-helper';
import type { TertiaryRequestExceptionDto } from './dto/tertiary-exceptions-appeals.dto';
import type { TertiaryExceptionPolicy } from './tertiary-policy-rules.helper';
import { tertiaryStateConflict } from './tertiary-attendance-decisions.helper';

const DAY_MS = 24 * 60 * 60 * 1000;

export const EXCEPTION_SELECT = {
  id: true,
  learner_id: true,
  exam_ref: true,
  exam_version: true,
  rule_id: true,
  exception_policy_id: true,
  reason: true,
  evidence_refs: true,
  state: true,
  requested_by: true,
  approved_by: true,
  expires_at: true,
  decided_at: true,
  supersedes_id: true,
} as const;

export interface ExceptionRow {
  id: string;
  learner_id: string;
  exam_ref: string;
  exam_version: number;
  rule_id: string;
  exception_policy_id: string;
  reason: string;
  evidence_refs: string[];
  state: string;
  requested_by: string;
  approved_by: string | null;
  expires_at: Date;
  decided_at: Date | null;
  supersedes_id: string | null;
}

export function toExceptionView(row: ExceptionRow) {
  return {
    id: row.id,
    learner_id: row.learner_id,
    exam_ref: row.exam_ref,
    exam_version: row.exam_version,
    rule_id: row.rule_id,
    state: row.state,
    requested_by: row.requested_by,
    approved_by: row.approved_by,
    expires_at: row.expires_at.toISOString(),
    decided_at: row.decided_at?.toISOString() ?? null,
    supersedes_id: row.supersedes_id,
  };
}

/** A request meets the approved exception policy's evidence and validity bounds. */
export function assertExceptionRequestWithinPolicy(
  dto: TertiaryRequestExceptionDto,
  policy: TertiaryExceptionPolicy,
  now: Date,
): void {
  const invalid = (message: string) =>
    new DomainException(ErrorCode.VALIDATION_FIELD_INVALID, message);
  if (dto.evidence_refs.length < policy.minimumEvidenceItems) {
    throw invalid('The exception policy requires more evidence');
  }
  const expiresAt = new Date(dto.expires_at).getTime();
  if (expiresAt <= now.getTime())
    throw invalid('expires_at must be in the future');
  if (expiresAt > now.getTime() + policy.maxValidityDays * DAY_MS) {
    throw invalid('expires_at exceeds the exception policy validity');
  }
}

/** Map an exceptionAdmissible refusal to its coded error. */
export function exceptionRefusal(refusal: ExceptionRefusal): DomainException {
  switch (refusal) {
    case 'capability_missing':
      return new DomainException(
        ErrorCode.TERTIARY_ATTENDANCE_CAPABILITY_REQUIRED,
        'Approving an academic exception needs the exception capability; a title is not enough',
      );
    case 'separation_of_duties':
      return new DomainException(
        ErrorCode.TERTIARY_ATTENDANCE_SEPARATION_OF_DUTIES,
        'The person who requested an exception cannot decide it',
      );
    case 'expired':
      return new DomainException(
        ErrorCode.TERTIARY_ATTENDANCE_EXCEPTION_EXPIRED,
        'The exception expired before it was decided',
      );
    case 'wrong_scope':
      return tertiaryStateConflict(
        'The exception does not cover this learner, exam and rule version',
      );
    default:
      return new DomainException(
        ErrorCode.VALIDATION_FIELD_INVALID,
        'An exception needs a reason and evidence',
      );
  }
}
