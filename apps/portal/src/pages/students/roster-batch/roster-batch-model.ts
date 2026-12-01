/**
 * Feature 96 roster batch — draft rows, paste parsing and client-side checks.
 *
 * FR-006 minimum data only: learner number, first name, last name, class
 * (cohort; its grade level comes from the class) and status. The period is
 * chosen once for the batch. No file is read: rows are typed or pasted text.
 * These checks only help the user; the backend validation pass is
 * authoritative (CLAUDE.md rule 10).
 */
import {
  LEARNER_BATCH_MAX_ITEMS,
  type LearnerBatchCreateInput,
  type RosterCohortOption,
} from '@/lib/api/learner-batches';
import type { RosterBatchStringKey, RosterBatchVars } from './roster-batch.strings';

export const ROSTER_FIELD_MAX = 100;
const LEARNER_NUMBER_PATTERN = /^[\p{L}\p{N}][\p{L}\p{N}/._-]*$/u;
const ACCEPTED_STATUS = 'enrolled';

export interface RosterDraftRow {
  key: string;
  learner_number: string;
  first_name: string;
  last_name: string;
  /** Class section id, or '' when not chosen / not resolved. */
  cohort_id: string;
  /** Pasted class text kept so an unresolved class can be explained. */
  cohort_text: string;
  /** Raw status text; only "enrolled" is accepted. */
  status: string;
}

export interface RosterFinding {
  row: number;
  key: RosterBatchStringKey;
  vars: RosterBatchVars;
  /** Blocking findings stop Validate; advisory ones are shown only. */
  blocking: boolean;
}

let rowSeq = 0;
export function newRosterRow(partial: Partial<RosterDraftRow> = {}): RosterDraftRow {
  rowSeq += 1;
  return {
    key: `r${Date.now().toString(36)}-${rowSeq}`,
    learner_number: '',
    first_name: '',
    last_name: '',
    cohort_id: '',
    cohort_text: '',
    status: ACCEPTED_STATUS,
    ...partial,
  };
}

function norm(value: string): string {
  return value.trim().toLocaleLowerCase();
}

/** Cohorts usable for a period (matches the backend target rule). */
export function cohortsForPeriod(
  cohorts: RosterCohortOption[],
  periodId: string
): RosterCohortOption[] {
  return cohorts.filter((c) => c.academic_year_id === null || c.academic_year_id === periodId);
}

export function cohortLabel(cohort: RosterCohortOption): string {
  return cohort.class_name && cohort.class_name !== cohort.name
    ? `${cohort.class_name} ${cohort.name}`
    : cohort.name;
}

export function resolveCohort(text: string, cohorts: RosterCohortOption[]): string {
  const wanted = norm(text);
  if (!wanted) return '';
  const hit = cohorts.find((c) => norm(c.name) === wanted || norm(cohortLabel(c)) === wanted);
  return hit?.id ?? '';
}

export interface PasteResult {
  rows: RosterDraftRow[];
  findings: RosterFinding[];
}

/**
 * Parse pasted text. A line must have 4 or 5 columns; any other shape is
 * refused rather than guessed (extra columns could carry data FR-006 forbids).
 */
export function parseRosterPaste(text: string, cohorts: RosterCohortOption[]): PasteResult {
  const rows: RosterDraftRow[] = [];
  const findings: RosterFinding[] = [];
  const lines = text.split(/\r?\n/);
  lines.forEach((line, index) => {
    if (!line.trim()) return;
    const cells = (line.includes('\t') ? line.split('\t') : line.split(',')).map((c) => c.trim());
    if (cells.length < 4 || cells.length > 5) {
      findings.push({
        row: index + 1,
        key: 'findingColumns',
        vars: { row: index + 1, found: cells.length },
        blocking: true,
      });
      return;
    }
    const [learner_number, first_name, last_name, cohortText, status] = cells;
    rows.push(
      newRosterRow({
        learner_number,
        first_name,
        last_name,
        cohort_text: cohortText,
        cohort_id: resolveCohort(cohortText, cohorts),
        status: status ? status : ACCEPTED_STATUS,
      })
    );
  });
  return { rows, findings };
}

function checkRequired(row: RosterDraftRow, n: number, findings: RosterFinding[]) {
  const fields: Array<[keyof RosterDraftRow, RosterBatchStringKey]> = [
    ['learner_number', 'colLearnerNumber'],
    ['first_name', 'colFirstName'],
    ['last_name', 'colLastName'],
  ];
  for (const [field, label] of fields) {
    const value = row[field].trim();
    if (!value) {
      findings.push({
        row: n,
        key: 'findingRequired',
        vars: { row: n, field: label },
        blocking: true,
      });
    } else if (value.length > ROSTER_FIELD_MAX) {
      findings.push({
        row: n,
        key: 'findingTooLong',
        vars: { row: n, field: label, max: ROSTER_FIELD_MAX },
        blocking: true,
      });
    }
  }
}

/**
 * Client-side findings for the draft. Field labels in `vars.field` are string
 * keys; the view translates them. Duplicates are advisory: the server keeps
 * the first and marks later ones `skipped_duplicate`.
 */
export function checkRosterRows(
  rows: RosterDraftRow[],
  cohorts: RosterCohortOption[]
): RosterFinding[] {
  const findings: RosterFinding[] = [];
  const firstRowByNumber = new Map<string, number>();
  const byId = new Map(cohorts.map((c) => [c.id, c]));
  rows.forEach((row, index) => {
    const n = index + 1;
    checkRequired(row, n, findings);
    const number = row.learner_number.trim();
    if (number && !LEARNER_NUMBER_PATTERN.test(number)) {
      findings.push({ row: n, key: 'findingLearnerNumber', vars: { row: n }, blocking: true });
    }
    const cohort = row.cohort_id ? byId.get(row.cohort_id) : undefined;
    if (!cohort) {
      findings.push(
        row.cohort_text.trim()
          ? {
              row: n,
              key: 'findingCohort',
              vars: { row: n, value: row.cohort_text.trim() },
              blocking: true,
            }
          : { row: n, key: 'findingRequired', vars: { row: n, field: 'colCohort' }, blocking: true }
      );
    } else if (!cohort.grade_level_id) {
      findings.push({ row: n, key: 'findingCohortGrade', vars: { row: n }, blocking: true });
    }
    if (norm(row.status) !== ACCEPTED_STATUS) {
      findings.push({ row: n, key: 'findingStatus', vars: { row: n }, blocking: true });
    }
    if (number) {
      const first = firstRowByNumber.get(number);
      if (first !== undefined) {
        findings.push({
          row: n,
          key: 'findingDuplicateLocal',
          vars: { row: n, value: number, first },
          blocking: false,
        });
      } else {
        firstRowByNumber.set(number, n);
      }
    }
  });
  return findings;
}

export function rosterRowsOverLimit(rows: RosterDraftRow[]): number {
  return Math.max(0, rows.length - LEARNER_BATCH_MAX_ITEMS);
}

/** Stable digest of what would be submitted; edits produce a new intent. */
export function rosterDraftDigest(
  organizationId: string,
  periodId: string,
  rows: RosterDraftRow[]
): string {
  return JSON.stringify([
    organizationId,
    periodId,
    rows.map((r) => [
      r.learner_number.trim(),
      r.first_name.trim(),
      r.last_name.trim(),
      r.cohort_id,
    ]),
  ]);
}

export function toLearnerBatchInput(
  intentId: string,
  organizationId: string,
  periodId: string,
  rows: RosterDraftRow[],
  _cohorts: RosterCohortOption[]
): LearnerBatchCreateInput {
  return {
    intent_id: intentId,
    organization_id: organizationId,
    academic_year_id: periodId,
    items: rows.map((row) => ({
      learner_number: row.learner_number.trim(),
      first_name: row.first_name.trim(),
      last_name: row.last_name.trim(),
      status: 'enrolled' as const,
    })),
  };
}
