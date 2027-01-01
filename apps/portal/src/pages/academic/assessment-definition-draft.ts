/**
 * Client contract and pure helpers for the assessment definition screens (US-02.2,
 * BP-ASSESSMENT-DEFINE-001). Decimals stay strings end to end; nothing here converts a maximum or
 * weight to a JavaScript number. Pickers are limited to the caller's live assignments.
 */
import {
  CALENDAR_DATE_PATTERN,
  EXACT_DECIMAL_PATTERN,
  NON_NEGATIVE_DECIMAL_PATTERN,
  isPositiveDecimal,
  isWeightInRange,
} from './assessment-screen-shared';

export interface AssessmentAssignmentPeriod {
  id: string;
  name: string;
}

export interface AssessmentAssignment {
  assignment_id: string;
  subject_id: string;
  subject_name: string;
  cohort_id: string;
  cohort_name: string;
  /** Published core designation for the class; absent when none. */
  is_core?: boolean;
  periods: AssessmentAssignmentPeriod[];
}

export interface AssignmentHolder {
  actor_id: string;
  display_name: string;
}

export interface AssessmentDefinitionVersion {
  definition_id: string;
  organization_id: string;
  period_id: string;
  subject_id: string;
  cohort_id: string;
  component_key: string;
  version: number;
  supersedes_version: number | null;
  policy_version_id: string;
  max_score: string;
  unit: string;
  weight: string;
  assessment_date: string;
  responsible_actor_ids: string[];
  /** Not yet exposed by the backend before a save (open question); undefined means unknown. */
  in_use?: boolean;
}

/** One subject/cohort pair the caller teaches, with the periods of its academic year. */
export interface AssignmentPair {
  key: string;
  subject_id: string;
  cohort_id: string;
  label: string;
  periods: AssessmentAssignmentPeriod[];
}

export function pairKey(subjectId: string, cohortId: string): string {
  return `${subjectId}|${cohortId}`;
}

/** Sections of one cohort collapse to one pair; periods are merged without duplicates. */
export function assignmentPairs(items: AssessmentAssignment[]): AssignmentPair[] {
  const byKey = new Map<string, AssignmentPair>();
  for (const item of items) {
    const key = pairKey(item.subject_id, item.cohort_id);
    const pair = byKey.get(key) ?? {
      key,
      subject_id: item.subject_id,
      cohort_id: item.cohort_id,
      label:
        `${item.subject_name} - ${item.cohort_name}` +
        (item.is_core === undefined ? '' : item.is_core ? ' (core)' : ' (optional)'),
      periods: [],
    };
    for (const period of item.periods) {
      if (!pair.periods.some((p) => p.id === period.id)) pair.periods.push(period);
    }
    byKey.set(key, pair);
  }
  return [...byKey.values()];
}

export interface DefinitionValues {
  policy_version_id: string;
  max_score: string;
  unit: string;
  weight: string;
  assessment_date: string;
  responsible_actor_ids: string[];
}

export interface DefinitionDraft extends DefinitionValues {
  pair_key: string;
  period_id: string;
  component_key: string;
}

export const EMPTY_VALUES: DefinitionValues = {
  policy_version_id: '',
  max_score: '',
  unit: '',
  weight: '',
  assessment_date: '',
  responsible_actor_ids: [],
};

export const EMPTY_DEFINITION_DRAFT: DefinitionDraft = {
  ...EMPTY_VALUES,
  pair_key: '',
  period_id: '',
  component_key: '',
};

export function validateDefinitionValues(values: DefinitionValues): Record<string, string> {
  const errors: Record<string, string> = {};
  if (values.policy_version_id === '')
    errors.policy_version_id = 'Choose the grading policy version.';
  if (values.max_score === '') {
    errors.max_score = 'Enter the maximum score. A blank maximum is not zero.';
  } else if (!EXACT_DECIMAL_PATTERN.test(values.max_score) || values.max_score.startsWith('-')) {
    errors.max_score = 'Enter a plain decimal number.';
  } else if (!isPositiveDecimal(values.max_score)) {
    errors.max_score = 'The maximum score must be greater than zero.';
  }
  if (values.unit.trim() === '') errors.unit = 'Enter a unit for the assessment.';
  if (!NON_NEGATIVE_DECIMAL_PATTERN.test(values.weight)) {
    errors.weight = 'Enter the weight as a plain decimal number.';
  } else if (!isWeightInRange(values.weight)) {
    errors.weight = 'The weight must be greater than zero and at most 100.';
  }
  if (!CALENDAR_DATE_PATTERN.test(values.assessment_date)) {
    errors.assessment_date = 'Enter the assessment date as YYYY-MM-DD.';
  }
  if (values.responsible_actor_ids.length === 0) {
    errors.responsible_actor_ids = 'Choose at least one responsible person.';
  }
  return errors;
}

export function validateDefinitionDraft(draft: DefinitionDraft): Record<string, string> {
  const errors = validateDefinitionValues(draft);
  if (draft.pair_key === '') errors.pair_key = 'Choose one of your subject and cohort assignments.';
  if (draft.period_id === '') errors.period_id = 'Choose the academic period.';
  if (draft.component_key.trim() === '') errors.component_key = 'Name the component.';
  return errors;
}

export function valuesBody(values: DefinitionValues) {
  return {
    policy_version_id: values.policy_version_id,
    max_score: values.max_score,
    unit: values.unit.trim(),
    weight: values.weight,
    assessment_date: values.assessment_date,
    responsible_actor_ids: [...values.responsible_actor_ids].sort(),
  };
}

export function valuesOf(version: AssessmentDefinitionVersion): DefinitionValues {
  return {
    policy_version_id: version.policy_version_id,
    max_score: version.max_score,
    unit: version.unit,
    weight: version.weight,
    assessment_date: version.assessment_date,
    responsible_actor_ids: [...version.responsible_actor_ids],
  };
}

/** Exact decimal string for display; blank is "Not entered", never 0. */
export function exactOrNotEntered(value: string | null | undefined): string {
  return value === null || value === undefined || value === '' ? 'Not entered' : value;
}

/** The retained-intent body of a stale refusal (FR-005), when the backend sent one. */
export interface StaleConflict {
  code: string;
  authored: Record<string, unknown>;
  current: { kind: string; value: unknown } | null;
}

function errorObject(error: unknown): Record<string, unknown> | null {
  const data = (error as { response?: { data?: unknown } } | null)?.response?.data;
  if (typeof data !== 'object' || data === null) return null;
  const nested = (data as { error?: unknown }).error;
  return typeof nested === 'object' && nested !== null
    ? (nested as Record<string, unknown>)
    : (data as Record<string, unknown>);
}

export function staleConflictOf(error: unknown): StaleConflict | null {
  const body = errorObject(error);
  if (!body || (body.code !== 'STALE_BASE_VERSION' && body.code !== 'POLICY_STALE')) return null;
  const details = body.details as
    | { authored_intent?: { fields?: Record<string, unknown> }; current_version?: unknown }
    | undefined;
  const current = details?.current_version as { kind: string; value: unknown } | undefined;
  return {
    code: body.code,
    authored: details?.authored_intent?.fields ?? {},
    current: current ?? null,
  };
}

/** Collision copy naming the clashing definition (from the refusal details or the loaded list). */
export function collisionMessage(
  error: unknown,
  known: AssessmentDefinitionVersion[],
  draft: { subject_id: string; cohort_id: string; period_id: string; component_key: string }
): string | null {
  const body = errorObject(error);
  if (!body || body.code !== 'COLLISION') return null;
  const fromServer = (body.details as { clashing_definition?: { component_key?: string; version?: number } })
    ?.clashing_definition;
  const clash =
    fromServer ??
    known.find(
      (d) =>
        d.subject_id === draft.subject_id &&
        d.cohort_id === draft.cohort_id &&
        d.period_id === draft.period_id &&
        d.component_key === draft.component_key.trim()
    );
  const name = clash?.component_key ?? draft.component_key.trim();
  const version = clash?.version ? ` (version ${clash.version})` : '';
  return `This clashes with the existing assessment "${name}"${version} for this subject, cohort and period. Open it or change the component.`;
}
