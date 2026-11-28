import {
  DART_PROJECTION_ROOT,
  TS_PROJECTION_ROOT,
  featureApiPaths,
  projectionMentions,
} from '../../common/testing/feature-projection-scan.spec-helper';
import { moduleControllers } from '../../common/testing/feature-route-dto-census.spec-helper';
import { LearnerMembershipModule } from '../learner-membership.module';
import * as ops from '../learner-membership-operations';

/**
 * Feature 22 FR-008 (BP-GLOBAL-AC-013). What IS true: each owned row carries
 * exactly one APPLIES/PENDING cell per global criterion under one register
 * profile, and every catalogue operation is blocked from activation while one
 * of its cells is PENDING. What is NOT: the row also requires the vocabulary
 * to be consumed unchanged by the generated TypeScript projection, and
 * packages/shared publishes no operation of this feature.
 */

describe('feature 22 FR-008 applicability and projections (unproven row, see the test title)', () => {
  it('feature 22 BP-GLOBAL-AC-013 FR-008 NOT_PROVEN (the generated TypeScript projection packages/shared carries no operation of this feature; the portal calls hand-written wrappers, and regenerating the projection is outside this backend lane): one cell per criterion, PENDING blocks activation, backend vocabulary; the TypeScript projection is absent', () => {
    for (const row of ops.LEARNER_MEMBERSHIP_REQUIREMENT_ROWS) {
      const entry = ops.LEARNER_MEMBERSHIP_GLOBAL_APPLICABILITY[row];
      expect(Object.keys(entry.cells).sort()).toEqual(
        [...ops.GLOBAL_ACCEPTANCE_CRITERIA].sort(),
      );
      expect(typeof entry.profile).toBe('string');
    }
    for (const id of ops.LEARNER_MEMBERSHIP_OPERATION_IDS) {
      expect(ops.activationBlockers(id).length).toBeGreaterThan(0);
      expect(() =>
        ops.admittedLearnerMembershipOperations(new Set([id])),
      ).toThrow();
    }
    const paths = featureApiPaths(moduleControllers(LearnerMembershipModule));
    expect(paths.length).toBe(15);
    expect(projectionMentions(TS_PROJECTION_ROOT, paths)).toEqual([]);
    // The generated Dart projection carries every path; the TypeScript one none.
    expect(projectionMentions(DART_PROJECTION_ROOT, paths)).toEqual(paths);
  });
});
