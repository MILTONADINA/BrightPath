import { createHash } from 'node:crypto';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  EXAMINATION_CODES,
  type CorrectionCycle,
} from './research-examination.helper';
import type { ResubmitCorrectionDto } from './dto/university-research-correction.dto';

/** Row shape of research_correction_cycles as read by the service. */
export interface CorrectionCycleRow {
  id: string;
  project_id: string;
  base_version: number;
  resubmitted_version: number;
  content_digest: string;
  intent_id: string;
  intent_digest: string;
  created_at: Date;
}

export function correctionDigest(
  projectId: string,
  dto: ResubmitCorrectionDto,
): string {
  return createHash('sha256')
    .update(JSON.stringify([projectId, dto.base_version, dto.content_digest]))
    .digest('hex');
}

export function correctionView(row: CorrectionCycleRow) {
  return {
    id: row.id,
    project_id: row.project_id,
    base_version: row.base_version,
    resubmitted_version: row.resubmitted_version,
    created_at: row.created_at,
  };
}

export function toCorrectionCycle(row: CorrectionCycleRow): CorrectionCycle {
  return {
    intentId: row.intent_id,
    examinedVersion: row.base_version,
    resubmittedVersion: row.resubmitted_version,
  };
}

/** Closed mapping from the pure verdict code to the registered error code. */
export function correctionDenial(code: string): DomainException {
  if (code === EXAMINATION_CODES.AUTHORITY_MISSING) {
    return new DomainException(
      ErrorCode.RESEARCH_AUTHORITY_MISSING,
      'Only the enrolled student may resubmit corrections',
      { missingDecision: 'student relationship' },
    );
  }
  return new DomainException(
    ErrorCode.RESEARCH_VERSION_CONFLICT,
    'The correction targets a superseded examined version',
  );
}
