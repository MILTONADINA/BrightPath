/**
 * Shared, deterministic fixtures for the BPA-DEPARTMENT-ACCEPTANCE validator
 * anchors (D2..D5). Test-only data: ids and category names, never school data.
 */
import {
  ApplicabilityRow,
  DEPARTMENT_ACCEPTANCE_ADVERSE_CATEGORIES,
  DepartmentAdverseCategory,
  DepartmentAtomicRow,
  EvidenceItem,
} from './graph-department-acceptance-policy-helper';

export const IMPLEMENTATION_AUTHOR_A = 'commit-author:implementer-a';
export const INDEPENDENT_REVIEWER_R = 'commit-author:reviewer-r';
export const FIXTURE_AC = 'BP-BLUEPRINT-0171-AC-001';
export const FIXTURE_REQUIREMENT = 'BP-BLUEPRINT-0171-001';
export const FIXTURE_OPERATION = 'backend:GET /api/v1/departments/:id';
export const FIXTURE_PROFILE = 'PILOT_ONLINE_ONLY';
export const FIXTURE_CRITERIA = Array.from(
  { length: 13 },
  (_, i) => `BP_GLOBAL_AC_${String(i + 1).padStart(3, '0')}`,
);

export function fixtureRow(
  overrides: Partial<DepartmentAtomicRow> = {},
): DepartmentAtomicRow {
  return {
    requirement_id: FIXTURE_REQUIREMENT,
    catalogue_operation_id: FIXTURE_OPERATION,
    acceptance_ids: [FIXTURE_AC],
    implementation_authors: [IMPLEMENTATION_AUTHOR_A],
    target_profile: FIXTURE_PROFILE,
    ...overrides,
  };
}

export function fixtureRegister(
  requirementId = FIXTURE_REQUIREMENT,
  decide: (
    criterion: string,
  ) => Pick<ApplicabilityRow, 'decision' | 'receipt_ref'> = () => ({
    decision: 'APPLIES',
    receipt_ref: null,
  }),
): ApplicabilityRow[] {
  return FIXTURE_CRITERIA.map((criterion) => ({
    requirement_id: requirementId,
    criterion,
    ...decide(criterion),
  }));
}

export function fixtureEvidence(
  category: DepartmentAdverseCategory | 'success_path',
  overrides: Partial<EvidenceItem> = {},
): EvidenceItem {
  const success = category === 'success_path';
  return {
    category,
    success_or_adverse: success ? 'SUCCESS_PATH' : 'ADVERSE',
    asserted_outcome: success ? 'ALLOWED' : 'DENIED',
    test_anchor: `JEST-CASE backend/src/departments/fixture.spec.ts::${category}`,
    reviewed_digest: `sha256:${category}`,
    current_digest: `sha256:${category}`,
    author: INDEPENDENT_REVIEWER_R,
    author_authority: 'ACTIVE',
    catalogue_operation_ids: [FIXTURE_OPERATION],
    acceptance_ids: [FIXTURE_AC],
    ...overrides,
  };
}

/** The complete fixture: success path plus every adverse category. */
export function completeEvidence(
  overrides: Partial<EvidenceItem> = {},
): EvidenceItem[] {
  return [
    fixtureEvidence('success_path', overrides),
    ...DEPARTMENT_ACCEPTANCE_ADVERSE_CATEGORIES.map((c) =>
      fixtureEvidence(c, overrides),
    ),
  ];
}

/** Production denies the route: the only evidence is a 403/404 test. */
export function denialOnlyEvidence(): EvidenceItem[] {
  return [
    fixtureEvidence('success_path', {
      asserted_outcome: 'DENIED',
      test_anchor:
        'JEST-CASE backend/src/departments/fixture.spec.ts::production denies the route',
    }),
  ];
}
