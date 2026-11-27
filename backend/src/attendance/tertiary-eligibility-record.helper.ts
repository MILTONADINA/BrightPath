import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { TertiaryRecordEligibilityDecisionDto } from './dto/tertiary-attendance-decisions.dto';
import { tertiaryStateConflict } from './tertiary-attendance-decisions.helper';

/** Columns a decision view exposes (no internal digest). */
export const ELIGIBILITY_DECISION_SELECT = {
  id: true,
  learner_id: true,
  exam_ref: true,
  exam_version: true,
  rule_id: true,
  projection_version: true,
  numerator: true,
  denominator: true,
  version_no: true,
  state: true,
  kind: true,
  reason: true,
  notice_reference: true,
  appeal_window_ends: true,
  override_expires: true,
  supersedes_id: true,
  decided_by: true,
  created_at: true,
} as const;

export interface EligibilityDecisionRow {
  id: string;
  learner_id: string;
  exam_ref: string;
  exam_version: number;
  rule_id: string;
  projection_version: string;
  numerator: number | null;
  denominator: number;
  version_no: number;
  state: string;
  kind: string;
  reason: string;
  notice_reference: string | null;
  appeal_window_ends: Date | null;
  override_expires: Date | null;
  supersedes_id: string | null;
  decided_by: string;
  created_at: Date;
}

export function toEligibilityDecisionView(row: EligibilityDecisionRow) {
  return {
    ...row,
    appeal_window_ends: row.appeal_window_ends?.toISOString() ?? null,
    override_expires: row.override_expires?.toISOString() ?? null,
    created_at: row.created_at.toISOString(),
  };
}

/**
 * Shape rules of a decision request (FR-001): an override names a linked base
 * and an expiry; OVERRIDDEN only through an override; a correction or override
 * always supersedes the current head; a first decision supersedes nothing.
 */
export function assertDecisionShape(
  dto: TertiaryRecordEligibilityDecisionDto,
  now: Date,
): void {
  const invalid = (message: string) =>
    new DomainException(ErrorCode.VALIDATION_FIELD_INVALID, message);
  if ((dto.kind === 'OVERRIDE') !== (dto.state === 'OVERRIDDEN')) {
    throw invalid(
      'OVERRIDDEN is recorded only by an OVERRIDE, and an OVERRIDE records OVERRIDDEN',
    );
  }
  if (dto.kind !== 'DECISION' && dto.base_version === 0) {
    throw invalid(
      'An override or correction must link the decision it supersedes',
    );
  }
  if (dto.kind === 'OVERRIDE') {
    if (!dto.override_expires || new Date(dto.override_expires) <= now) {
      throw invalid('An override needs a future expiry');
    }
  }
  if ((dto.base_version === 0) !== (dto.supersedes_id === undefined)) {
    throw invalid('supersedes_id is required exactly when base_version > 0');
  }
}

/** The chain head must equal the caller's base: otherwise the base is stale. */
export function assertChainBase(
  head: { id: string; version_no: number } | null,
  dto: TertiaryRecordEligibilityDecisionDto,
): void {
  const headVersion = head?.version_no ?? 0;
  if (
    headVersion !== dto.base_version ||
    (head && head.id !== dto.supersedes_id)
  ) {
    throw new DomainException(
      ErrorCode.TERTIARY_ATTENDANCE_STALE_BASE,
      'The decision changed since it was read; reload and decide on the current version',
      { current_version: headVersion },
    );
  }
}

/** Map a policy-helper refusal to its coded error. */
export function decisionRefusal(
  refusal: 'policy_missing' | 'pending_evidence' | 'stale' | 'reason_required',
): DomainException {
  switch (refusal) {
    case 'policy_missing':
      return new DomainException(
        ErrorCode.TERTIARY_ATTENDANCE_POLICY_MISSING,
        'No approved eligibility rule applies; nothing was created',
      );
    case 'pending_evidence':
      return new DomainException(
        ErrorCode.TERTIARY_ATTENDANCE_PENDING_EVIDENCE,
        'Attendance evidence is incomplete; only PENDING or UNDER_REVIEW may be recorded',
      );
    case 'stale':
      return new DomainException(
        ErrorCode.TERTIARY_ATTENDANCE_STALE_BASE,
        'The attendance projection changed since it was reviewed',
      );
    default:
      return tertiaryStateConflict('A reason is required');
  }
}
