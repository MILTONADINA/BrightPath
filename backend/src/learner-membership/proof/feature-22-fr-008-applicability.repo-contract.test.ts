import {
  DART_PROJECTION_ROOT,
  featureApiPaths,
  featureOperations,
  projectionMentions,
  tsProjectionProblems,
} from '../../common/testing/feature-projection-scan.spec-helper';
import { moduleControllers } from '../../common/testing/feature-route-dto-census.spec-helper';
import { LearnerMembershipModule } from '../learner-membership.module';
import * as ops from '../learner-membership-operations';

/**
 * Feature 22 FR-008 (BP-GLOBAL-AC-013). What IS true: each owned row carries
 * exactly one APPLIES/PENDING cell per global criterion under one register
 * profile, and every catalogue operation is blocked from activation while one
 * of its cells is PENDING. The operation vocabulary is consumed unchanged by both
 * generated projections: every operation of the feature is in the generated
 * TypeScript table (packages/shared) with the method, path, tags and x-*
 * vocabulary of backend/openapi.json, and its path is in the generated Dart
 * projection.
 */

describe('feature 22 FR-008 applicability and projections', () => {
  it('feature 22 BP-GLOBAL-AC-013 FR-008 one cell per criterion, PENDING blocks activation, and the backend operation vocabulary is carried unchanged by the generated TypeScript and Dart projections', () => {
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
    const controllers = moduleControllers(LearnerMembershipModule);
    const paths = featureApiPaths(controllers);
    expect(paths.length).toBe(15);
    // Every operation of the feature is in the generated TypeScript table with
    // the method, path, tags and x-* vocabulary of backend/openapi.json.
    const operations = featureOperations(controllers);
    expect(operations.length).toBeGreaterThan(0);
    expect(operations.length).toBeGreaterThanOrEqual(paths.length);
    expect(tsProjectionProblems(operations)).toEqual([]);
    // ... and the generated Dart projection carries every path.
    expect(projectionMentions(DART_PROJECTION_ROOT, paths)).toEqual(paths);
  });
});
