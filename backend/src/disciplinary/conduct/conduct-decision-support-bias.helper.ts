import { ConductGateError } from './conduct-errors';

/**
 * FR-016 (BP-BLUEPRINT-0745-001): a decision-support proposal must be
 * bias-evaluated. This is the pure, explainable part of that evaluation: a
 * screen over the proposal's named sources that refuses any protected or proxy
 * attribute the feature-60 spec names. FR-016 forbids replacing disability and
 * safeguarding context with labels; FR-021 forbids combining counseling, health
 * and transport data into conduct inferences. It is not a statistical
 * (outcome-disparity) evaluation of a model.
 */
export const PROTECTED_SOURCE_CATEGORIES = [
  'disability',
  'safeguarding',
  'counseling',
  'health',
  'transport',
] as const;

export interface DecisionSupportBiasEvaluation {
  readonly method: 'protected_source_screen';
  readonly screenedSources: readonly string[];
  readonly excludedCategories: readonly string[];
  readonly passed: true;
}

/** Spelling variants that name the same protected category. */
const CATEGORY_VARIANTS: Readonly<Record<string, string>> = {
  counselling: 'counseling',
};

/**
 * True when one word of the field is a protected category. Words split on any
 * non-alphanumeric character and on camelCase boundaries, so
 * `disabilityStatus`, `health-condition` and `counselling_notes` are screened
 * the same as their snake_case forms.
 */
function namesProtectedCategory(field: string): boolean {
  const tokens = field
    .replace(/([a-z0-9])([A-Z])/g, '$1_$2')
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .map((token) => CATEGORY_VARIANTS[token] ?? token);
  return PROTECTED_SOURCE_CATEGORIES.some((category) =>
    tokens.includes(category),
  );
}

/**
 * Screen the sources and return the evaluation that was run. The refusal
 * message is fixed and never echoes the offending field.
 */
export function evaluateDecisionSupportBias(
  sourceFields: readonly string[],
): DecisionSupportBiasEvaluation {
  if (sourceFields.some(namesProtectedCategory)) {
    throw new ConductGateError(
      'PROTECTED_SOURCE_DENIED',
      'A protected or proxy attribute cannot be a decision-support source',
    );
  }
  return {
    method: 'protected_source_screen',
    screenedSources: [...sourceFields],
    excludedCategories: [...PROTECTED_SOURCE_CATEGORIES],
    passed: true,
  };
}
