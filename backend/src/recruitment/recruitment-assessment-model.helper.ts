import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { Prisma } from '@prisma/client';

export interface AssessmentRow {
  id: string;
  organization_id: string;
  application_id: string;
  interviewer_user_id: string;
  criterion_version: number;
  scores: Prisma.JsonValue;
  notes_minimised: string | null;
  digest: string;
  intent_id: string;
  recorded_at: Date;
}

/** Every essential criterion is scored exactly once, and nothing else is scored. */
export function assertScoresCoverCriteria(
  criteria: string[],
  scores: Record<string, number>,
): void {
  const expected = [...criteria].sort();
  const given = Object.keys(scores).sort();
  const complete =
    expected.length > 0 &&
    expected.length === given.length &&
    expected.every((criterion, index) => criterion === given[index]) &&
    Object.values(scores).every((value) => Number.isFinite(value));
  if (!complete) {
    throw new DomainException(
      ErrorCode.RECRUITMENT_ASSESSMENT_SCORES_INCOMPLETE,
      'The scorecard must score every essential criterion of the approved revision',
    );
  }
}

export function projectAssessment(row: AssessmentRow) {
  return {
    id: row.id,
    application_id: row.application_id,
    criterion_version: row.criterion_version,
    scores: row.scores,
    notes: row.notes_minimised,
    recorded_at: row.recorded_at.toISOString(),
  };
}
