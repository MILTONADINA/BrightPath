import { createHash } from 'node:crypto';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  EXAMINATION_CODES,
  minimisedExaminerView,
  type ExaminerRule,
} from './research-examination.helper';
import type { AppointExaminerDto } from './dto/university-research-examiner.dto';

/** Row shape of examiner_rules as read by the service. */
export interface ExaminerRuleRow {
  version: number;
  external_examiner_required: boolean | null;
  viva_required: boolean | null;
}

/** Null when no rule row is current; a null field stays null (never defaulted). */
export function toExaminerRule(
  row: ExaminerRuleRow | null,
): ExaminerRule | null {
  if (row === null) return null;
  return {
    externalExaminerRequired: row.external_examiner_required,
    vivaRequired: row.viva_required,
  };
}

export function examinerDigest(
  projectId: string,
  dto: AppointExaminerDto,
): string {
  return createHash('sha256')
    .update(JSON.stringify([projectId, dto.examiner_id, dto.external]))
    .digest('hex');
}

/** The examiner identity leaves the module only as a minimised reference. */
export function examinerAppointmentView(row: {
  id: string;
  project_id: string;
  examiner_id: string;
  external: boolean;
  rule_version: number;
  created_at: Date;
}) {
  return {
    id: row.id,
    project_id: row.project_id,
    examiner: minimisedExaminerView(row.examiner_id),
    external: row.external,
    rule_version: row.rule_version,
    created_at: row.created_at,
  };
}

/** Closed mapping from the pure verdict code to the registered error code. */
export function examinerDenial(code: string): DomainException {
  if (code === EXAMINATION_CODES.RULE_NOT_CONFIGURED) {
    return new DomainException(
      ErrorCode.RESEARCH_RULE_NOT_CONFIGURED,
      'The programme examiner rule is not configured; no examiner can be appointed',
    );
  }
  return new DomainException(
    ErrorCode.RESEARCH_EXAMINER_NOT_ELIGIBLE,
    'The examiner is not eligible: supervisor, conflict or external rule',
  );
}
