import {
  DART_PROJECTION_ROOT,
  TS_PROJECTION_ROOT,
  featureApiPaths,
  projectionMentions,
} from '../common/testing/feature-projection-scan.spec-helper';
import { moduleControllers } from '../common/testing/feature-route-dto-census.spec-helper';
import { LocalePolicyModule } from './locale-policy.module';
import {
  LOCALE_POLICY_APPLICABILITY,
  LOCALE_POLICY_OPERATIONS,
  operationAdmitted,
  requirementActivatable,
} from './locale-policy-operations.catalogue';

/**
 * Feature 24 FR-008 (BP-GLOBAL-AC-013). What IS true: each owned row carries
 * exactly one APPLIES/PENDING cell per global criterion, a PENDING cell blocks
 * activation whatever the catalogue's admission says, and every operation
 * names a row of this register. What is NOT: the row also requires the
 * vocabulary to be consumed unchanged by the generated TypeScript projection,
 * and packages/shared publishes no operation of this feature.
 */

describe('feature 24 FR-008 applicability and projections (unproven row, see the test title)', () => {
  it('feature 24 BP-GLOBAL-AC-013 FR-008 NOT_PROVEN (the generated TypeScript projection packages/shared carries no operation of this feature; the portal calls hand-written wrappers, and regenerating the projection is outside this backend lane): one cell per criterion, PENDING blocks activation, backend vocabulary; the TypeScript projection is absent', () => {
    const criteria = Array.from(
      { length: 13 },
      (_, i) => `BP-GLOBAL-AC-${String(i + 1).padStart(3, '0')}`,
    );
    for (const [requirement, cells] of Object.entries(
      LOCALE_POLICY_APPLICABILITY,
    )) {
      expect(Object.keys(cells).sort()).toEqual(criteria);
      expect(Object.values(cells)).toContain('PENDING');
      expect(requirementActivatable(requirement)).toBe(false);
    }
    for (const op of LOCALE_POLICY_OPERATIONS) {
      expect(LOCALE_POLICY_APPLICABILITY[op.requirement]).toBeDefined();
      expect(operationAdmitted(op.id)).toBe(false);
    }
    const paths = featureApiPaths(moduleControllers(LocalePolicyModule));
    expect(paths.length).toBe(12);
    expect(projectionMentions(TS_PROJECTION_ROOT, paths)).toEqual([]);
    // The generated Dart projection carries every path; the TypeScript one none.
    expect(projectionMentions(DART_PROJECTION_ROOT, paths)).toEqual(paths);
  });
});
