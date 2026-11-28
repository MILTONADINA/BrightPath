import {
  DART_PROJECTION_ROOT,
  TS_PROJECTION_ROOT,
  featureApiPaths,
  projectionMentions,
} from '../common/testing/feature-projection-scan.spec-helper';
import { moduleControllers } from '../common/testing/feature-route-dto-census.spec-helper';
import { IdentityModule } from './identity.module';
import {
  GLOBAL_CRITERIA,
  IDENTITY_REQUIREMENT_APPLICABILITY,
  IDENTITY_REQUIREMENT_IDS,
  isRequirementAdmitted,
} from './identity-requirement-gate';

/**
 * Feature 21 FR-008 (BP-GLOBAL-AC-013). What IS true: each owned row carries
 * exactly one APPLIES/PENDING cell per global criterion under one register
 * profile, and a PENDING cell refuses activation even when a profile names the
 * row. What is NOT: the row also requires the vocabulary to be consumed
 * unchanged by the generated TypeScript projection, and packages/shared
 * publishes no operation of this feature.
 */

describe('feature 21 FR-008 applicability and projections (unproven row, see the test title)', () => {
  it('feature 21 BP-GLOBAL-AC-013 FR-008 NOT_PROVEN (the generated TypeScript projection packages/shared carries no operation of this feature; the portal calls hand-written wrappers, and regenerating the projection is outside this backend lane): one cell per criterion, PENDING blocks activation, backend vocabulary; the TypeScript projection is absent', () => {
    expect(Object.keys(IDENTITY_REQUIREMENT_APPLICABILITY).sort()).toEqual(
      [...IDENTITY_REQUIREMENT_IDS].sort(),
    );
    for (const id of IDENTITY_REQUIREMENT_IDS) {
      const row = IDENTITY_REQUIREMENT_APPLICABILITY[id];
      expect(Object.keys(row.cells).sort()).toEqual(
        [...GLOBAL_CRITERIA].sort(),
      );
      expect(Object.values(row.cells)).toContain('PENDING');
      expect(isRequirementAdmitted(id, new Set([id]))).toBe(false);
    }
    const paths = featureApiPaths(moduleControllers(IdentityModule));
    expect(paths.length).toBe(22);
    expect(projectionMentions(TS_PROJECTION_ROOT, paths)).toEqual([]);
    // The generated Dart projection carries every path; the TypeScript one none.
    expect(projectionMentions(DART_PROJECTION_ROOT, paths)).toEqual(paths);
  });
});
