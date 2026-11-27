import { DomainException } from './errors/domain.exception';
import { ErrorCode } from './errors/error-codes';
import {
  assertDepartmentAcceptance,
  summariseDepartmentAcceptance,
  type ApplicabilityRow,
  type DepartmentAtomicRow,
  type EvidenceItem,
} from './graph-department-acceptance-policy-helper';

const ROW: DepartmentAtomicRow = {
  requirement_id: 'BP-BLUEPRINT-0171-001',
  catalogue_operation_id: 'backend:GET /api/v1/departments/:id',
  acceptance_ids: ['BP-BLUEPRINT-0171-AC-001'],
  implementation_authors: ['commit-author:implementer-a'],
  target_profile: null,
};

const REGISTER: ApplicabilityRow[] = [
  {
    requirement_id: 'BP-BLUEPRINT-0171-001',
    criterion: 'BP_GLOBAL_AC_001',
    decision: 'APPLIES',
    receipt_ref: null,
  },
];

function evidence(overrides: Partial<EvidenceItem> = {}): EvidenceItem {
  return {
    category: 'success_path',
    success_or_adverse: 'SUCCESS_PATH',
    asserted_outcome: 'ALLOWED',
    test_anchor: 'JEST-CASE fixture',
    reviewed_digest: 'digest-a',
    current_digest: 'digest-a',
    author: 'commit-author:reviewer-r',
    author_authority: 'ACTIVE',
    catalogue_operation_ids: [ROW.catalogue_operation_id],
    acceptance_ids: ['BP-BLUEPRINT-0171-AC-001'],
    ...overrides,
  };
}

function expectMalformed(run: () => void, problem: string): void {
  try {
    run();
    throw new Error('expected malformed');
  } catch (error) {
    expect(error).toBeInstanceOf(DomainException);
    expect((error as DomainException).code).toBe(
      ErrorCode.VALIDATION_DEPARTMENT_ACCEPTANCE_MALFORMED_INPUT,
    );
    expect((error as DomainException).message).toContain(problem);
  }
}

describe('department acceptance malformed input', () => {
  it('rejects an empty acceptance id list and a blank author', () => {
    expectMalformed(
      () =>
        assertDepartmentAcceptance(
          [{ ...ROW, acceptance_ids: [] }],
          [],
          REGISTER,
        ),
      'acceptance_ids is missing',
    );
    expectMalformed(
      () =>
        assertDepartmentAcceptance(
          [{ ...ROW, implementation_authors: [''] }],
          [],
          REGISTER,
        ),
      'implementation_authors is missing',
    );
    expectMalformed(
      () =>
        assertDepartmentAcceptance(
          [{ ...ROW, target_profile: 1 as unknown as string }],
          [],
          REGISTER,
        ),
      'target_profile must be a string or null',
    );
  });

  it('rejects an unknown applicability decision', () => {
    expectMalformed(
      () =>
        assertDepartmentAcceptance(
          [ROW],
          [],
          [{ ...REGISTER[0], decision: 'MAYBE' as 'APPLIES' }],
        ),
      'unknown applicability decision',
    );
  });

  it('rejects evidence that is not a success path or an adverse category', () => {
    expectMalformed(
      () =>
        assertDepartmentAcceptance(
          [ROW],
          [evidence({ test_anchor: '' })],
          REGISTER,
        ),
      'test anchor is missing',
    );
    expectMalformed(
      () =>
        assertDepartmentAcceptance(
          [ROW],
          [evidence({ category: 'duplicate_write' })],
          REGISTER,
        ),
      'a success-path item must use the success_path category',
    );
    expectMalformed(
      () =>
        assertDepartmentAcceptance(
          [ROW],
          [
            evidence({
              success_or_adverse: 'ADVERSE',
              category: 'success_path',
            }),
          ],
          REGISTER,
        ),
      'unknown category',
    );
    expectMalformed(
      () =>
        assertDepartmentAcceptance(
          [ROW],
          [evidence({ success_or_adverse: 'OTHER' as 'ADVERSE' })],
          REGISTER,
        ),
      'success_or_adverse must be SUCCESS_PATH or ADVERSE',
    );
    expectMalformed(
      () =>
        assertDepartmentAcceptance(
          [ROW],
          [evidence({ asserted_outcome: 'MAYBE' as 'ALLOWED' })],
          REGISTER,
        ),
      'asserted_outcome must be ALLOWED or DENIED',
    );
    expectMalformed(
      () =>
        assertDepartmentAcceptance(
          [ROW],
          [evidence({ author_authority: 'GONE' as 'ACTIVE' })],
          REGISTER,
        ),
      'author_authority must be ACTIVE or REVOKED',
    );
    expectMalformed(
      () =>
        assertDepartmentAcceptance([ROW], [evidence({ author: '' })], REGISTER),
      'author is missing',
    );
    expectMalformed(
      () =>
        assertDepartmentAcceptance(
          [ROW],
          [evidence({ reviewed_digest: '' })],
          REGISTER,
        ),
      'reviewed digest is missing',
    );
    expectMalformed(
      () =>
        assertDepartmentAcceptance(
          [ROW],
          [
            evidence({
              catalogue_operation_ids: undefined as unknown as string[],
            }),
          ],
          REGISTER,
        ),
      'operation ids and acceptance ids are required',
    );
  });

  it('sorts equal missing-category keys without reordering them', () => {
    const summary = summariseDepartmentAcceptance([
      {
        requirement_id: ROW.requirement_id,
        catalogue_operation_id: ROW.catalogue_operation_id,
        target_profile: null,
        verdict: 'REJECTED',
        reasons: [
          { code: 'MISSING_ADVERSE_CATEGORY', subject: 'same' },
          { code: 'MISSING_ADVERSE_CATEGORY', subject: 'same' },
        ],
      },
    ]);
    expect(summary.by_missing_category).toEqual({ same: 2 });
    expect(summary.by_verdict.REJECTED).toBe(1);
  });
});
