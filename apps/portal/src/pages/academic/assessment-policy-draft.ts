/**
 * Pure draft rules for the grading policy form (BP-ASSESSMENT-POLICY-001). No I/O and no
 * arithmetic on weights: every check is an exact decimal-string pattern or a text comparison.
 */
import {
  CALENDAR_DATE_PATTERN,
  NON_NEGATIVE_DECIMAL_PATTERN,
  ROUNDING_POLICY_OPTIONS,
  isPositiveDecimal,
  isWeightInRange,
  type AssessmentWeight,
} from './assessment-screen-shared';

export const STATUS_KEYS = ['absent', 'exempt', 'accommodated', 'not_assessed'] as const;
export type StatusKey = (typeof STATUS_KEYS)[number];
export const STATUS_LABELS: Record<StatusKey, string> = {
  absent: 'Absent',
  exempt: 'Exempt',
  accommodated: 'Accommodated',
  not_assessed: 'Not assessed',
};
const STATUS_TREATMENT_COPY = 'Not entered is not zero. Choose how this status counts.';

export interface PolicyDraft {
  effective_from: string;
  rounding_policy: string;
  required_total: string;
  weights: AssessmentWeight[];
  status: Record<StatusKey, string>;
}

export const EMPTY_DRAFT: PolicyDraft = {
  effective_from: '',
  // FR-007: no platform-default rounding rule; the school's written policy chooses it.
  rounding_policy: '',
  required_total: '',
  weights: [{ component_key: '', weight: '' }],
  status: { absent: '', exempt: '', accommodated: '', not_assessed: '' },
};

export function validatePolicyDraft(draft: PolicyDraft): Record<string, string> {
  const errors: Record<string, string> = {};
  if (!CALENDAR_DATE_PATTERN.test(draft.effective_from)) {
    errors.effective_from = 'Enter the effective date as YYYY-MM-DD.';
  }
  if (!(ROUNDING_POLICY_OPTIONS as readonly string[]).includes(draft.rounding_policy)) {
    errors.rounding_policy = 'Choose a rounding policy from the list.';
  }
  if (!isPositiveDecimal(draft.required_total)) {
    errors.required_total = 'Enter the required weight total as a plain decimal number above zero.';
  }
  draft.weights.forEach((row, index) => {
    if (row.component_key.trim() === '') {
      errors[`weights.${index}.component_key`] = 'Name the component.';
    }
    if (!NON_NEGATIVE_DECIMAL_PATTERN.test(row.weight)) {
      errors[`weights.${index}.weight`] = 'Enter the weight as a plain decimal number.';
    } else if (!isWeightInRange(row.weight)) {
      errors[`weights.${index}.weight`] = 'The weight must be greater than zero and at most 100.';
    }
  });
  for (const key of STATUS_KEYS) {
    if (draft.status[key] === '') {
      errors[`status.${key}`] = `${STATUS_LABELS[key]}: ${STATUS_TREATMENT_COPY}`;
    }
  }
  return errors;
}

export function toPolicyBody(draft: PolicyDraft, organizationId: string, intentId: string) {
  return {
    organization_id: organizationId,
    effective_from: draft.effective_from,
    rounding_policy: draft.rounding_policy,
    required_total: draft.required_total,
    weights: draft.weights.map((row) => ({
      component_key: row.component_key.trim(),
      weight: row.weight,
    })),
    status_semantics: Object.fromEntries(STATUS_KEYS.map((key) => [key, draft.status[key]])),
    intent_id: intentId,
  };
}
