/**
 * Client-side mirror of the publish ambiguity rules in
 * backend/src/finance/fee-policy-validation.helper.ts. It only decides whether
 * to offer Publish; the backend re-checks every write and every publish.
 */
import type { FeePolicyDueRule, FeePolicyDraftFields } from './fee-policies';

export const DUE_OFFSET_MAX: Record<FeePolicyDueRule, number> = {
  day_of_month: 31,
  days_after_issue: 366,
};

export type FeePolicyProblem =
  | 'cohort'
  | 'currency'
  | 'due_rule'
  | 'discount_precedence'
  | 'fee_structures';

export const FEE_POLICY_PROBLEM_LABELS: Record<FeePolicyProblem, string> = {
  cohort: 'a cohort (one grade level, or all grades)',
  currency: 'a three-letter currency code',
  due_rule: 'a due rule and an offset within its range',
  discount_precedence: 'a discount order with no blanks or repeats',
  fee_structures: 'at least one fee item',
};

export function parseDiscountPrecedence(text: string): string[] {
  return text
    .split(',')
    .map((entry) => entry.trim())
    .filter((entry) => entry.length > 0);
}

export function feePolicyDraftProblems(
  draft: Pick<
    FeePolicyDraftFields,
    | 'cohort_grade_level_id'
    | 'cohort_all_grades'
    | 'currency'
    | 'due_rule'
    | 'due_offset'
    | 'discount_precedence'
    | 'fee_structure_ids'
  >,
): FeePolicyProblem[] {
  const problems: FeePolicyProblem[] = [];
  if ((draft.cohort_grade_level_id !== null) === draft.cohort_all_grades) {
    problems.push('cohort');
  }
  if (!draft.currency || !/^[A-Z]{3}$/.test(draft.currency)) {
    problems.push('currency');
  }
  const offsetOk =
    draft.due_rule !== null &&
    draft.due_offset !== null &&
    Number.isInteger(draft.due_offset) &&
    draft.due_offset >= 1 &&
    draft.due_offset <= DUE_OFFSET_MAX[draft.due_rule];
  if (!offsetOk) problems.push('due_rule');
  const precedence = draft.discount_precedence.map((entry) =>
    entry.trim().toLowerCase(),
  );
  if (
    precedence.length === 0 ||
    precedence.some((entry) => entry === '') ||
    new Set(precedence).size !== precedence.length
  ) {
    problems.push('discount_precedence');
  }
  if (draft.fee_structure_ids.length === 0) problems.push('fee_structures');
  return problems;
}
