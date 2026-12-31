/**
 * Feature 30 AS-GL1: the Grade Levels screen's routes are listed, pending and
 * deny-only. Listing enables nothing.
 */
import { FOUNDER_SETUP_CAPABILITIES } from '../school-signup/school-signup-setup-grants.helper';
import { RELEASE_CATALOGUE_ENTRIES } from './release-catalogue.entries';
import { decideCatalogueGate } from './release-catalogue-gate.helper';

const ROWS: readonly [string, string, string][] = [
  [
    'GET /api/v1/academic/grade-levels',
    'academic.grade_level.list',
    'BP-SCHOOL-GRADE-LIST-001',
  ],
  [
    'POST /api/v1/academic/grade-levels',
    'academic.grade_level.add',
    'BP-SCHOOL-GRADE-ADD-001',
  ],
  [
    'GET /api/v1/academic/grade-levels/:id',
    'academic.grade_level.read',
    'BP-SCHOOL-GRADE-READ-001',
  ],
  [
    'PATCH /api/v1/academic/grade-levels/:id',
    'academic.grade_level.update',
    'BP-SCHOOL-GRADE-AMEND-001',
  ],
  [
    'DELETE /api/v1/academic/grade-levels/:id',
    'academic.grade_level.delete',
    'BP-SCHOOL-GRADE-REMOVE-001',
  ],
];

describe.each(ROWS)('AS-GL1 %s', (binding, operation, requirement) => {
  const entry = RELEASE_CATALOGUE_ENTRIES.find((e) => e.binding === binding);

  it('has one deny-only row under its own pending id', () => {
    expect(entry).toMatchObject({
      catalogue_operation_id: operation,
      requirement_id: requirement,
      deny_only: true,
    });
    expect(
      RELEASE_CATALOGUE_ENTRIES.filter((e) => e.requirement_id === requirement),
    ).toHaveLength(1);
  });

  it('is refused even when the operation id is admitted', () => {
    expect(
      decideCatalogueGate({
        binding,
        index: new Map(RELEASE_CATALOGUE_ENTRIES.map((e) => [e.binding, e])),
        admitted: new Set([operation]),
      }),
    ).toMatchObject({ allow: false, code: 'RELEASE.OPERATION.DISABLED' });
  });
});

describe('AS-GL4 the sign-up founder', () => {
  it('is stored the grant that opens the Grade Levels menu entry', () => {
    expect(FOUNDER_SETUP_CAPABILITIES).toContain('BP-ACADEMIC-LEVEL-001');
  });
});
