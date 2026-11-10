import { createHash } from 'node:crypto';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { IssueResearchResultDto } from './dto/university-research-result.dto';
import type { ResearchResultVersion } from './research-result-publication.helper';
import { EXAMINATION_CODES } from './research-examination.helper';

/** Row shape of research_results as read by the service. */
export interface ResearchResultRow {
  id: string;
  project_id: string;
  version: number;
  outcome_label: string;
  reasons: unknown;
  award_projection: string;
  issued_by: string;
  intent_digest: string;
  created_at: Date;
}

export function resultDigest(
  projectId: string,
  dto: IssueResearchResultDto,
): string {
  return createHash('sha256')
    .update(
      JSON.stringify([
        projectId,
        dto.outcome_label.trim(),
        dto.reasons.map((reason) => [
          reason.text.trim(),
          reason.source_ref.trim(),
        ]),
      ]),
    )
    .digest('hex');
}

/** Maps a stored reasons JSON value back to the versioned shape. */
export function storedReasons(
  reasons: unknown,
): ResearchResultVersion['reasons'] {
  if (!Array.isArray(reasons)) return [];
  return reasons.map((reason: { text: string; sourceRef: string }) => ({
    text: reason.text,
    sourceRef: reason.sourceRef,
  }));
}

export function resultView(row: ResearchResultRow) {
  return {
    id: row.id,
    project_id: row.project_id,
    version: row.version,
    outcome_label: row.outcome_label,
    reasons: storedReasons(row.reasons).map((reason) => ({
      text: reason.text,
      source_ref: reason.sourceRef,
    })),
    award_projection: row.award_projection,
    issued_by: row.issued_by,
    created_at: row.created_at,
  };
}

/** Closed mapping from the pure verdict code to the registered error code. */
export function resultDenial(code: string): DomainException {
  if (code === EXAMINATION_CODES.AUTHORITY_MISSING) {
    return new DomainException(
      ErrorCode.RESEARCH_AUTHORITY_MISSING,
      'The graduate board authority for this result is not granted',
      { missingDecision: 'research.result.issue' },
    );
  }
  if (code === EXAMINATION_CODES.OUTCOME_NOT_ISSUED) {
    return new DomainException(
      ErrorCode.RESEARCH_OUTCOME_NOT_ISSUED,
      'No board decision is recorded for this research project yet',
    );
  }
  return new DomainException(
    ErrorCode.RESEARCH_REASON_REQUIRED,
    'Every result reason needs its text and a source reference',
  );
}
