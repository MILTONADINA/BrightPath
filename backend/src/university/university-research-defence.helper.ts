import { createHash } from 'node:crypto';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  EXAMINATION_CODES,
  type DefenceAttendance,
} from './research-examination.helper';
import type { ResearchSchoolInterval } from './research-school-time.helper';
import {
  capstoneDenial,
  isCapstoneCode,
} from './university-research-capstone.helper';
import type {
  IssueDecisionDto,
  RecordDefenceDto,
} from './dto/university-research-defence.dto';

/** Row shape of research_defence_records as read by the service. */
export interface DefenceRecordRow {
  id: string;
  project_id: string;
  calendar_interval_id: string;
  attendance: string;
  accommodation: string;
  vocabulary_version: string;
  intent_id: string;
  intent_digest: string;
  created_at: Date;
}

/** Row shape of research_calendar_intervals (kind defence) as read by the service. */
export interface DefenceIntervalRow {
  id: string;
  starts_at: Date;
  ends_at: Date;
  timezone: string;
  timezone_rule_version: string;
}

export function defenceDigest(
  projectId: string,
  dto: RecordDefenceDto,
): string {
  return createHash('sha256')
    .update(
      JSON.stringify([
        projectId,
        dto.defence_interval_id,
        dto.attendance,
        dto.accommodation.trim(),
        dto.vocabulary_version.trim(),
      ]),
    )
    .digest('hex');
}

export function decisionDigest(
  projectId: string,
  dto: IssueDecisionDto,
): string {
  return createHash('sha256')
    .update(
      JSON.stringify([
        projectId,
        dto.defence_record_id,
        dto.label.trim(),
        dto.reasons.map((reason) => reason.trim()),
      ]),
    )
    .digest('hex');
}

export function defenceView(row: DefenceRecordRow) {
  return {
    id: row.id,
    project_id: row.project_id,
    defence_interval_id: row.calendar_interval_id,
    attendance: row.attendance,
    vocabulary_version: row.vocabulary_version,
    created_at: row.created_at,
  };
}

export function decisionView(row: {
  id: string;
  project_id: string;
  defence_record_id: string;
  label: string;
  vocabulary_version: string;
  created_at: Date;
}) {
  return {
    id: row.id,
    project_id: row.project_id,
    defence_record_id: row.defence_record_id,
    label: row.label,
    vocabulary_version: row.vocabulary_version,
    created_at: row.created_at,
  };
}

/** The school-local interval as the pure verdict reads it (instants, zone, rule version). */
export function toSchoolInterval(
  row: DefenceIntervalRow,
): ResearchSchoolInterval {
  return {
    startsAt: row.starts_at.toISOString(),
    endsAt: row.ends_at.toISOString(),
    timezone: row.timezone,
    timezoneRuleVersion: row.timezone_rule_version,
  };
}

/** Closed mapping from the pure defence verdict code to the registered error code. */
export function defenceDenial(
  code: string,
  missing: readonly string[] = [],
): DomainException {
  if (isCapstoneCode(code)) return capstoneDenial(code, missing);
  if (code === EXAMINATION_CODES.RULE_NOT_CONFIGURED) {
    return new DomainException(
      ErrorCode.RESEARCH_RULE_NOT_CONFIGURED,
      'The programme decision vocabulary version is not configured',
    );
  }
  if (code === 'ACCOMMODATION_REQUIRED') {
    return new DomainException(
      ErrorCode.RESEARCH_DEFENCE_ACCOMMODATION_REQUIRED,
      "Accommodation must be stated, or recorded as 'none'",
    );
  }
  return new DomainException(
    ErrorCode.RESEARCH_INTERVAL_INVALID,
    'The defence must reference a valid school-local interval',
  );
}

/** Closed mapping from the pure decision verdict code to the registered error code. */
export function decisionDenial(code: string): DomainException {
  if (code === EXAMINATION_CODES.AUTHORITY_MISSING) {
    return new DomainException(
      ErrorCode.RESEARCH_AUTHORITY_MISSING,
      'Only the currently appointed examiner may issue this decision',
      { missingDecision: 'appointed examiner' },
    );
  }
  if (code === EXAMINATION_CODES.RULE_NOT_CONFIGURED) {
    return new DomainException(
      ErrorCode.RESEARCH_RULE_NOT_CONFIGURED,
      'The programme decision vocabulary version is not configured',
    );
  }
  if (code === 'DECISION_LABEL_NOT_APPROVED') {
    return new DomainException(
      ErrorCode.RESEARCH_DECISION_LABEL_NOT_APPROVED,
      'The decision label is not in the programme vocabulary',
    );
  }
  if (code === EXAMINATION_CODES.OUTCOME_NOT_ISSUED) {
    return new DomainException(
      ErrorCode.RESEARCH_OUTCOME_NOT_ISSUED,
      'No attended defence is recorded, so no decision can be issued',
    );
  }
  return new DomainException(
    ErrorCode.RESEARCH_REASON_REQUIRED,
    'A decision needs at least one stated reason',
  );
}

export function isAttended(
  attendance: string,
): attendance is DefenceAttendance {
  return (
    attendance === 'attended' ||
    attendance === 'absent' ||
    attendance === 'not_recorded'
  );
}
