import { BadRequestException } from '@nestjs/common';

/** Editable draft columns that decide whether a policy is unambiguous. */
export interface FeePolicyDraftShape {
  cohort_grade_level_id: string | null;
  cohort_all_grades: boolean;
  currency: string | null;
  due_rule: string | null;
  due_offset: number | null;
  discount_precedence: string[];
  fee_structure_ids: string[];
}

const DUE_OFFSET_MAX: Record<string, number> = {
  day_of_month: 31,
  days_after_issue: 366,
};

function dueOffsetInRange(rule: string, offset: number): boolean {
  const max = DUE_OFFSET_MAX[rule];
  return (
    max !== undefined &&
    Number.isInteger(offset) &&
    offset >= 1 &&
    offset <= max
  );
}

/**
 * Publish-time ambiguity (BP-FEE-POLICY-DRAFT-AC-001): a draft with an ambiguous
 * or missing cohort, currency, due rule or discount precedence cannot publish.
 * Returns the failing field names; an empty list means the draft is publishable.
 */
export function feePolicyAmbiguities(draft: FeePolicyDraftShape): string[] {
  const problems: string[] = [];
  // Cohort is exactly one of a grade level or the explicit all-grades flag.
  if ((draft.cohort_grade_level_id !== null) === draft.cohort_all_grades) {
    problems.push('cohort');
  }
  if (!draft.currency || !/^[A-Z]{3}$/.test(draft.currency)) {
    problems.push('currency');
  }
  if (
    !draft.due_rule ||
    draft.due_offset === null ||
    !dueOffsetInRange(draft.due_rule, draft.due_offset)
  ) {
    problems.push('due_rule');
  }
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
  if (draft.fee_structure_ids.length === 0) {
    problems.push('fee_structures');
  }
  return problems;
}

/** Draft writes must be shape-valid even when incomplete (the database rejects the rest). */
export function assertFeePolicyDraftShape(draft: FeePolicyDraftShape): void {
  if (draft.cohort_grade_level_id !== null && draft.cohort_all_grades) {
    throw new BadRequestException(
      'Set either cohort_grade_level_id or cohort_all_grades, not both',
    );
  }
  if ((draft.due_rule === null) !== (draft.due_offset === null)) {
    throw new BadRequestException(
      'due_rule and due_offset must be set together',
    );
  }
  if (
    draft.due_rule !== null &&
    draft.due_offset !== null &&
    !dueOffsetInRange(draft.due_rule, draft.due_offset)
  ) {
    throw new BadRequestException(
      'due_offset is outside the range for due_rule',
    );
  }
}

export function assertFeePolicyPublishable(draft: FeePolicyDraftShape): void {
  const ambiguous = feePolicyAmbiguities(draft);
  if (ambiguous.length > 0) {
    throw new BadRequestException(
      `Fee policy draft is not publishable; ambiguous or missing: ${ambiguous.join(', ')}`,
    );
  }
}
