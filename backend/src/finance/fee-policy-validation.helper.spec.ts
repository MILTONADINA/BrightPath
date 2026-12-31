import { BadRequestException } from '@nestjs/common';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  assertFeePolicyDraftShape,
  assertFeePolicyPublishable,
  feePolicyAmbiguities,
  FeePolicyDraftShape,
} from './fee-policy-validation.helper';

const GRADE_LEVEL_ID = '33333333-3333-4333-8333-333333333333';
const FEE_ID = '66666666-6666-4666-8666-666666666666';

const complete = (
  overrides: Partial<FeePolicyDraftShape> = {},
): FeePolicyDraftShape => ({
  cohort_grade_level_id: GRADE_LEVEL_ID,
  cohort_all_grades: false,
  currency: 'KES',
  due_rule: 'day_of_month',
  due_offset: 10,
  discount_precedence: ['sibling', 'early_payment'],
  fee_structure_ids: [FEE_ID],
  fee_item_ids: [],
  ...overrides,
});

describe('feePolicyAmbiguities (BP-FEE-POLICY-DRAFT-AC-001)', () => {
  it('accepts a complete, unambiguous draft', () => {
    expect(feePolicyAmbiguities(complete())).toEqual([]);
  });

  it('accepts an explicit all-grades cohort with no grade level', () => {
    expect(
      feePolicyAmbiguities(
        complete({ cohort_grade_level_id: null, cohort_all_grades: true }),
      ),
    ).toEqual([]);
  });

  it('rejects an ambiguous cohort: neither a grade level nor all-grades', () => {
    expect(
      feePolicyAmbiguities(
        complete({ cohort_grade_level_id: null, cohort_all_grades: false }),
      ),
    ).toEqual(['cohort']);
  });

  it('rejects an ambiguous cohort: a grade level and all-grades together', () => {
    expect(feePolicyAmbiguities(complete({ cohort_all_grades: true }))).toEqual(
      ['cohort'],
    );
  });

  it('rejects a missing or malformed currency', () => {
    expect(feePolicyAmbiguities(complete({ currency: null }))).toEqual([
      'currency',
    ]);
    expect(feePolicyAmbiguities(complete({ currency: 'kes' }))).toEqual([
      'currency',
    ]);
    expect(feePolicyAmbiguities(complete({ currency: 'KENYA' }))).toEqual([
      'currency',
    ]);
  });

  it('rejects a missing due rule and an out-of-range due offset', () => {
    expect(
      feePolicyAmbiguities(complete({ due_rule: null, due_offset: null })),
    ).toEqual(['due_rule']);
    expect(
      feePolicyAmbiguities(
        complete({ due_rule: 'day_of_month', due_offset: 32 }),
      ),
    ).toEqual(['due_rule']);
    expect(
      feePolicyAmbiguities(
        complete({ due_rule: 'days_after_issue', due_offset: 367 }),
      ),
    ).toEqual(['due_rule']);
  });

  it('rejects an empty or duplicated discount precedence', () => {
    expect(feePolicyAmbiguities(complete({ discount_precedence: [] }))).toEqual(
      ['discount_precedence'],
    );
    expect(
      feePolicyAmbiguities(
        complete({ discount_precedence: ['Sibling', ' sibling '] }),
      ),
    ).toEqual(['discount_precedence']);
  });

  it('rejects a policy with no fee structures', () => {
    expect(feePolicyAmbiguities(complete({ fee_structure_ids: [] }))).toEqual([
      'fee_structures',
    ]);
  });

  it('reports every ambiguous field together', () => {
    expect(
      feePolicyAmbiguities(
        complete({
          cohort_grade_level_id: null,
          currency: null,
          due_rule: null,
          due_offset: null,
          discount_precedence: [],
          fee_structure_ids: [],
        }),
      ),
    ).toEqual([
      'cohort',
      'currency',
      'due_rule',
      'discount_precedence',
      'fee_structures',
    ]);
  });
});

describe('assertFeePolicyPublishable', () => {
  it('throws the typed 400 ambiguity error naming the ambiguous fields, without ids', () => {
    let caught: unknown;
    try {
      assertFeePolicyPublishable(complete({ currency: null }));
    } catch (error) {
      caught = error;
    }
    // FR-015 (BP-FEE-POLICY-DRAFT-AC-001): a typed, field-naming refusal.
    expect(caught).toBeInstanceOf(DomainException);
    expect(caught).toMatchObject({
      code: ErrorCode.FINANCE_FEE_POLICY_AMBIGUOUS,
      status: 400,
      details: { fields: ['currency'] },
    });
    expect((caught as Error).message).toContain('currency');
    expect((caught as Error).message).not.toContain(GRADE_LEVEL_ID);
  });

  it('does not throw for a publishable draft', () => {
    expect(() => assertFeePolicyPublishable(complete())).not.toThrow();
  });
});

describe('assertFeePolicyDraftShape', () => {
  it('accepts an incomplete draft that is shape-valid', () => {
    expect(() =>
      assertFeePolicyDraftShape(
        complete({
          cohort_grade_level_id: null,
          currency: null,
          due_rule: null,
          due_offset: null,
        }),
      ),
    ).not.toThrow();
  });

  it('rejects a cohort that sets both grade level and all-grades (would violate the DB check)', () => {
    expect(() =>
      assertFeePolicyDraftShape(complete({ cohort_all_grades: true })),
    ).toThrow(BadRequestException);
  });

  it('rejects a due rule without its offset, or an offset without its rule', () => {
    expect(() =>
      assertFeePolicyDraftShape(complete({ due_offset: null })),
    ).toThrow('due_rule and due_offset must be set together');
    expect(() =>
      assertFeePolicyDraftShape(complete({ due_rule: null })),
    ).toThrow('due_rule and due_offset must be set together');
  });

  it('rejects a due offset outside the range for its rule', () => {
    expect(() =>
      assertFeePolicyDraftShape(
        complete({ due_rule: 'day_of_month', due_offset: 40 }),
      ),
    ).toThrow('due_offset is outside the range for due_rule');
  });
});
