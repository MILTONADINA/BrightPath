import {
  DART_PROJECTION_ROOT,
  featureApiPaths,
  featureOperations,
  projectionMentions,
  tsProjectionProblems,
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
 * row. The operation vocabulary is consumed unchanged by both
 * generated projections: every operation of the feature is in the generated
 * TypeScript table (packages/shared) with the method, path, tags and x-*
 * vocabulary of backend/openapi.json, and its path is in the generated Dart
 * projection.
 */

describe('feature 21 FR-008 applicability and projections', () => {
  it('feature 21 BP-GLOBAL-AC-013 FR-008 one cell per criterion, PENDING blocks activation, and the backend operation vocabulary is carried unchanged by the generated TypeScript and Dart projections', () => {
    expect(Object.keys(IDENTITY_REQUIREMENT_APPLICABILITY).sort()).toEqual(
      [...IDENTITY_REQUIREMENT_IDS].sort(),
    );
    for (const id of IDENTITY_REQUIREMENT_IDS) {
      const row = IDENTITY_REQUIREMENT_APPLICABILITY[id];
      expect(Object.keys(row.cells).sort()).toEqual(
        [...GLOBAL_CRITERIA].sort(),
      );
      // Only the owner-settled row (signed receipt OWNER-CELLS-FIRST-SCHOOL-20261218)
      // is free of PENDING cells; it activates only when a profile admits it.
      const pending = Object.values(row.cells).includes('PENDING');
      expect({ id, pending }).toEqual({
        id,
        pending: id !== 'BP-INVITATION-ISSUE-001',
      });
      expect(isRequirementAdmitted(id, new Set([id]))).toBe(!pending);
      expect(isRequirementAdmitted(id, new Set())).toBe(false);
    }
    const controllers = moduleControllers(IdentityModule);
    const paths = featureApiPaths(controllers);
    // 24 = 22 + item 20's staff recovery link issue and invitation reissue (BP-IDENTITY-RECOVERY-ASSIST-001,
    // BP-INVITATION-REISSUE-001, batch 75). 26 = the operator's revoke and
    // reissue of an administrator invitation (J034); its list shares a path.
    expect(paths.length).toBe(26);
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
