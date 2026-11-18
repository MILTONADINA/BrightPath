import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { FileAppealDto, ResolveAppealDto } from './dto/appeal.dto';

export interface AppealView {
  id: string;
  application_id: string;
  decision_id: string;
  appeal_state: string;
  resolution: string | null;
  resolved_at: Date | null;
  intent_id: string;
  created_at: Date;
}

export interface StoredAppeal extends AppealView {
  organization_id: string;
  filed_by: string;
  filed_reason: string;
}

export function toAppealView(row: AppealView): AppealView {
  return {
    id: row.id,
    application_id: row.application_id,
    decision_id: row.decision_id,
    appeal_state: row.appeal_state,
    resolution: row.resolution,
    resolved_at: row.resolved_at,
    intent_id: row.intent_id,
    created_at: row.created_at,
  };
}

/** A replayed intent must carry the same filing content; otherwise it is a conflict. */
export function appealFileReplayOrConflict(
  row: StoredAppeal,
  decisionId: string,
  dto: FileAppealDto,
): AppealView {
  const same =
    row.decision_id === decisionId &&
    row.organization_id === dto.organization_id &&
    row.filed_reason === dto.reason;
  if (!same) {
    throw new DomainException(
      ErrorCode.IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST,
      'This intent was already used for a different appeal.',
    );
  }
  return toAppealView(row);
}

/** A replayed resolution must name the same appeal and the same resolution. */
export function appealResolveReplayOrConflict(
  row: StoredAppeal,
  appealId: string,
  dto: ResolveAppealDto,
): AppealView {
  const same =
    row.id === appealId &&
    row.organization_id === dto.organization_id &&
    row.resolution === dto.resolution;
  if (!same) {
    throw new DomainException(
      ErrorCode.IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST,
      'This intent was already used for a different appeal resolution.',
    );
  }
  return toAppealView(row);
}

export function appealConflict(message: string): DomainException {
  return new DomainException(
    ErrorCode.ADMISSIONS_APPEAL_STATE_CONFLICT,
    message,
  );
}

export function reviewerConflicted(): DomainException {
  return new DomainException(
    ErrorCode.ADMISSIONS_APPEAL_REVIEWER_CONFLICTED,
    'The appeal reviewer took part in the original decision or filed the appeal.',
  );
}
