import { BadRequestException } from '@nestjs/common';
import { ErrorCode } from '../common/errors/error-codes';
import { DomainException } from '../common/errors/domain.exception';

/** Editable draft columns that decide whether a policy is unambiguous. */
export interface FeePolicyDraftShape {
  cohort_grade_level_id: string | null;
  cohort_all_grades: boolean;
  currency: string | null;
  due_rule: string | null;
  due_offset: number | null;
  discount_precedence: string[];
  fee_structure_ids: string[];
  fee_item_ids: string[];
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
  // A version needs at least one fee: a structure or an item (FR-015.a).
  if (draft.fee_structure_ids.length + draft.fee_item_ids.length === 0) {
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

/**
 * BP-FEE-POLICY-DRAFT-AC-001: an ambiguous draft never publishes, so it can
 * never issue obligations (invoicing reads only published versions). The error
 * names the failing fields only, never a value.
 */
export function assertFeePolicyPublishable(draft: FeePolicyDraftShape): void {
  const ambiguous = feePolicyAmbiguities(draft);
  if (ambiguous.length > 0) {
    throw new DomainException(
      ErrorCode.FINANCE_FEE_POLICY_AMBIGUOUS,
      `Fee policy draft is not publishable; ambiguous or missing: ${ambiguous.join(', ')}`,
      { fields: ambiguous },
    );
  }
}

/** The ambiguity-deciding columns of a create request; omitted fields stay unset. */
export function draftShapeFromCreate(dto: {
  cohort_grade_level_id?: string | null;
  cohort_all_grades?: boolean;
  currency?: string | null;
  due_rule?: string | null;
  due_offset?: number | null;
  discount_precedence?: string[];
  fee_structure_ids?: string[];
  fee_item_ids?: string[];
}): FeePolicyDraftShape {
  return {
    cohort_grade_level_id: dto.cohort_grade_level_id ?? null,
    cohort_all_grades: dto.cohort_all_grades ?? false,
    currency: dto.currency ?? null,
    due_rule: dto.due_rule ?? null,
    due_offset: dto.due_offset ?? null,
    discount_precedence: dto.discount_precedence ?? [],
    fee_structure_ids: dto.fee_structure_ids ?? [],
    fee_item_ids: dto.fee_item_ids ?? [],
  };
}

/** The stored draft shape with the caller's sent fields laid over it. */
export function mergeDraftShape(
  draft: FeePolicyDraftShape,
  patch: Partial<FeePolicyDraftShape>,
): FeePolicyDraftShape {
  return {
    cohort_grade_level_id: draft.cohort_grade_level_id,
    cohort_all_grades: draft.cohort_all_grades,
    currency: draft.currency,
    due_rule: draft.due_rule,
    due_offset: draft.due_offset,
    discount_precedence: draft.discount_precedence,
    fee_structure_ids: draft.fee_structure_ids,
    fee_item_ids: draft.fee_item_ids,
    ...patch,
  };
}

/** Keeps only fields the caller actually sent, so omitted fields stay unchanged. */
export function definedFields<T extends object>(dto: T): Partial<T> {
  return Object.fromEntries(
    Object.entries(dto).filter(([, value]) => value !== undefined),
  ) as Partial<T>;
}
