import { RELEASE_CATALOGUE_ENTRIES } from './release-catalogue.entries';

/** features/feature-24 LG-6, LG-7 (PROVISIONAL): the reads are catalogued. */
describe('LG-6 release catalogue entries of the locale-policy reads', () => {
  it.each([
    [
      'academic.level_structure.list',
      'GET /api/v1/academic/level-structures',
      'BP-ACADEMIC-LEVEL-001',
    ],
    [
      'academic.level_structure.read',
      'GET /api/v1/academic/level-structures/:id',
      'BP-ACADEMIC-LEVEL-001',
    ],
    [
      'academic.subject.list',
      'GET /api/v1/academic/subject-versions',
      'BP-ACADEMIC-SUBJECT-001',
    ],
    [
      'academic.subject.read',
      'GET /api/v1/academic/subject-versions/:id',
      'BP-ACADEMIC-SUBJECT-001',
    ],
    [
      'academic.locale_policy.read',
      'GET /api/v1/settings/locale-policy',
      'BP-ACADEMIC-LEVEL-001',
    ],
  ])('%s is an effect-free read of %s', (operationId, binding, requirement) => {
    const entries = RELEASE_CATALOGUE_ENTRIES.filter(
      (entry) => entry.binding === binding,
    );
    expect(entries).toHaveLength(1);
    expect(entries[0]).toMatchObject({
      catalogue_operation_id: operationId,
      requirement_id: requirement,
      scope_kind: 'TENANT_SCHOOL_RESOURCE',
      effect_class: 'NONE',
      idempotency: 'NONE',
    });
  });
});
