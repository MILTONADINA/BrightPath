import {
  classifyTvetOutcomeValue,
  deriveTvetCompetency,
  type TvetCompetencyDerivation,
  type TvetComponentOutcome,
} from './tvet-competency-derivation';
import type { TvetCompetencyRuleVersion } from './tvet-competency-rule';

/** Stored value for a row that holds no component outcome (never a failure). */
export const TVET_UNASSESSED_STORED_RESULT = 'unassessed';

export interface TvetLegacyAssessmentRow {
  id: string;
  assessor_id: string;
  theory_result: string | null;
  practical_result: string | null;
  overall_result: string;
}

/**
 * FR-002: project a stored assessment row under a rule. A row without any
 * component outcome is `unassessed` even when its legacy `overall_result`
 * column still carries the old failure default, and its stored overall value
 * is never read as an assessed failure.
 */
export function projectTvetAssessmentRow(
  rule: TvetCompetencyRuleVersion,
  row: TvetLegacyAssessmentRow,
): TvetCompetencyDerivation {
  const outcomes: TvetComponentOutcome[] = [];
  const push = (key: string, value: string | null) => {
    if (value === null || value === '') return;
    outcomes.push({
      id: `${row.id}:${key}`,
      componentKey: key,
      value,
      assessorId: row.assessor_id,
      ruleVersionId: rule.id,
      invalidated: false,
    });
  };
  push('theory', row.theory_result);
  push('practical', row.practical_result);
  const present = outcomes.filter((o) =>
    rule.composition.components.includes(o.componentKey),
  );
  return deriveTvetCompetency(rule, present);
}

/** Overall value to persist for a new row; unassessed when nothing recorded. */
export function storedTvetOverallResult(
  rule: TvetCompetencyRuleVersion,
  row: Omit<TvetLegacyAssessmentRow, 'overall_result'>,
): string {
  const d = projectTvetAssessmentRow(rule, { ...row, overall_result: '' });
  if (d.state === 'assessed' && d.result) {
    classifyTvetOutcomeValue(rule, d.result);
    return d.result;
  }
  return TVET_UNASSESSED_STORED_RESULT;
}

/** Stored value for a legacy row holding only some of its components. */
export const TVET_PENDING_STORED_RESULT = 'pending';

/**
 * FR-002 for the legacy `/tvet/assessments` write path (retired in the
 * contract step): a row with no component outcome is stored `unassessed` and a
 * row with only one component is `pending`; neither is ever stored as the
 * legacy failure value. Only a row carrying both legacy components is
 * classified, and that classification remains the legacy path's own rule.
 */
export function legacyTvetStoredOverallResult(
  theory: string | null | undefined,
  practical: string | null | undefined,
): string {
  const hasTheory = typeof theory === 'string' && theory !== '';
  const hasPractical = typeof practical === 'string' && practical !== '';
  if (!hasTheory && !hasPractical) return TVET_UNASSESSED_STORED_RESULT;
  if (!hasTheory || !hasPractical) return TVET_PENDING_STORED_RESULT;
  return theory === 'competent' && practical === 'competent'
    ? 'competent'
    : 'not_yet_competent';
}

/**
 * Legacy progress status vocabulary: an `unassessed` row (or none) reads as
 * `not_assessed`, matching the legacy counts; `pending` stays `pending`.
 */
export function legacyTvetUnitStatus(
  overall: string | null | undefined,
): string {
  if (overall === 'competent' || overall === 'not_yet_competent')
    return overall;
  if (overall === TVET_PENDING_STORED_RESULT) return TVET_PENDING_STORED_RESULT;
  return 'not_assessed';
}

/** Legacy placeholder projection (not_assessed / pending), else null. */
export function legacyPlaceholderStatus(
  overall: string | null | undefined,
): string | null {
  const legacy = legacyTvetUnitStatus(overall);
  return legacy === 'not_assessed' || legacy === TVET_PENDING_STORED_RESULT
    ? legacy
    : null;
}
