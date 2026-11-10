import { describe, expect, it } from 'vitest';
import {
  feePolicyDraftProblems,
  parseDiscountPrecedence,
} from './fee-policy-rules';

const complete = {
  cohort_grade_level_id: null,
  cohort_all_grades: true,
  currency: 'KES',
  due_rule: 'day_of_month' as const,
  due_offset: 10,
  discount_precedence: ['sibling', 'staff'],
  fee_structure_ids: ['fee-1'],
};

describe('fee policy publish rules (mirror of BP-FEE-POLICY-DRAFT-AC-001)', () => {
  it('accepts a complete draft', () => {
    expect(feePolicyDraftProblems(complete)).toEqual([]);
  });

  it('flags an ambiguous cohort: both a grade level and all-grades, or neither', () => {
    expect(
      feePolicyDraftProblems({ ...complete, cohort_grade_level_id: 'g-1' }),
    ).toContain('cohort');
    expect(
      feePolicyDraftProblems({ ...complete, cohort_all_grades: false }),
    ).toContain('cohort');
  });

  it('flags a missing or malformed currency', () => {
    expect(feePolicyDraftProblems({ ...complete, currency: null })).toContain('currency');
    expect(feePolicyDraftProblems({ ...complete, currency: 'kes' })).toContain('currency');
  });

  it('checks the due offset against its own rule range', () => {
    expect(feePolicyDraftProblems({ ...complete, due_offset: 32 })).toContain('due_rule');
    expect(
      feePolicyDraftProblems({ ...complete, due_rule: 'days_after_issue', due_offset: 366 }),
    ).toEqual([]);
    expect(feePolicyDraftProblems({ ...complete, due_rule: null })).toContain('due_rule');
  });

  it('rejects an empty, blank or repeated discount precedence, case-insensitively', () => {
    expect(feePolicyDraftProblems({ ...complete, discount_precedence: [] })).toContain(
      'discount_precedence',
    );
    expect(
      feePolicyDraftProblems({ ...complete, discount_precedence: ['Sibling', 'sibling'] }),
    ).toContain('discount_precedence');
  });

  it('requires at least one fee item', () => {
    expect(feePolicyDraftProblems({ ...complete, fee_structure_ids: [] })).toEqual([
      'fee_structures',
    ]);
  });

  it('parses the typed precedence list without blanks', () => {
    expect(parseDiscountPrecedence(' sibling, ,staff ,')).toEqual(['sibling', 'staff']);
    expect(parseDiscountPrecedence('')).toEqual([]);
  });
});
