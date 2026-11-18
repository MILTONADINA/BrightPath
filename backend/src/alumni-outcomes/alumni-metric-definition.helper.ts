/**
 * FR-001 / FR-002 / US-49.1: a metric definition binds every element the
 * spec names, or nothing is collected and nothing is labelled complete.
 * Pure functions: the policy is testable without a database.
 */
export const METRIC_DEFINITION_ELEMENTS = [
  'event_inventory_ref',
  'purpose',
  'legal_basis_ref',
  'population',
  'denominator_rule',
  'nonresponse_rule',
  'window',
  'retention',
  'min_cohort',
  'access_rule',
  'correction_route',
  'kill_switch_owner_ref',
] as const;

export type MetricDefinitionElement =
  (typeof METRIC_DEFINITION_ELEMENTS)[number];

export type MetricDefinitionInput = Partial<
  Record<MetricDefinitionElement, string | number | null>
>;

export type MetricState = 'ACTIVE' | 'WITHDRAWN';

export type MetricCompleteness = 'NOT_MEASURED' | 'INCOMPLETE' | 'COMPLETE';

/**
 * Platform minimum cohort (LB-08-SUPPRESSION, DECIDED-PENDING-EVIDENCE): an
 * aggregate leaving the school's authorised staff is suppressed below 10
 * people. A definition may raise it, never lower it.
 */
export const PLATFORM_MIN_COHORT = 10;

function present(value: unknown): boolean {
  if (value === null || value === undefined) return false;
  if (typeof value === 'string') return value.trim().length > 0;
  if (typeof value === 'number') return Number.isFinite(value);
  return false;
}

/** Elements absent from a definition; any absence denies collection. */
export function missingDefinitionElements(
  def: MetricDefinitionInput,
): MetricDefinitionElement[] {
  const missing = METRIC_DEFINITION_ELEMENTS.filter((e) => !present(def[e]));
  const minCohort = def.min_cohort;
  if (
    !missing.includes('min_cohort') &&
    (typeof minCohort !== 'number' || minCohort < PLATFORM_MIN_COHORT)
  ) {
    missing.push('min_cohort');
  }
  return missing;
}

export interface MetricDefinitionView extends MetricDefinitionInput {
  state: MetricState;
  kill_switch_engaged: boolean;
}

export interface MetricValueView {
  numerator: string | null;
  denominator: string | null;
  nonresponse_count: number | null;
  cohort_size: number | null;
  source_evidence_ref: string | null;
  nonresponse_evidence_ref: string | null;
}

/** May this definition collect now? (FR-001: absence of anything denies.) */
export function collectionAllowed(def: MetricDefinitionView | null): boolean {
  return (
    !!def &&
    def.state === 'ACTIVE' &&
    !def.kill_switch_engaged &&
    missingDefinitionElements(def).length === 0
  );
}

/**
 * FR-002: COMPLETE needs an allowed definition, a value with a non-null
 * denominator AND nonresponse count, and both source and nonresponse evidence.
 * A missing definition, an engaged kill switch or a withdrawn claim is
 * NOT_MEASURED - never a zero.
 */
export function completenessLabel(
  def: MetricDefinitionView | null,
  value: MetricValueView | null,
): MetricCompleteness {
  if (!collectionAllowed(def) || !value) return 'NOT_MEASURED';
  if (value.denominator === null || value.numerator === null) {
    return 'NOT_MEASURED';
  }
  const complete =
    value.nonresponse_count !== null &&
    present(value.source_evidence_ref) &&
    present(value.nonresponse_evidence_ref);
  return complete ? 'COMPLETE' : 'INCOMPLETE';
}

export interface MetricReadProjection {
  completeness: MetricCompleteness;
  suppressed: boolean;
  missing_elements: MetricDefinitionElement[];
  numerator: string | null;
  denominator: string | null;
  nonresponse_count: number | null;
}

/**
 * The only shape a metric is read in. A suppressed value carries no number
 * and no count (deny mode); NOT_MEASURED carries no number either.
 */
export function projectMetricRead(
  def: MetricDefinitionView | null,
  value: MetricValueView | null,
): MetricReadProjection {
  const completeness = completenessLabel(def, value);
  const missing = def
    ? missingDefinitionElements(def)
    : [...METRIC_DEFINITION_ELEMENTS];
  const minCohort =
    def && typeof def.min_cohort === 'number'
      ? Math.max(def.min_cohort, PLATFORM_MIN_COHORT)
      : PLATFORM_MIN_COHORT;
  const suppressed =
    completeness !== 'NOT_MEASURED' &&
    (value?.cohort_size ?? 0) < minCohort;
  const disclose = completeness !== 'NOT_MEASURED' && !suppressed;
  return {
    completeness: suppressed ? 'NOT_MEASURED' : completeness,
    suppressed,
    missing_elements: missing,
    numerator: disclose ? (value?.numerator ?? null) : null,
    denominator: disclose ? (value?.denominator ?? null) : null,
    nonresponse_count: disclose ? (value?.nonresponse_count ?? null) : null,
  };
}
