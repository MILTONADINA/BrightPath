import {
  DART_PROJECTION_ROOT,
  featureApiPaths,
  featureOperations,
  projectionMentions,
  tsProjectionProblems,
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
 * names a row of this register. The operation vocabulary is consumed
 * unchanged by both generated projections: every operation of the feature is
 * in the generated TypeScript table (packages/shared) with the method, path,
 * tags and x-* vocabulary of backend/openapi.json, and its path is in the
 * generated Dart projection.
 */

describe('feature 24 FR-008 applicability and projections', () => {
  it('feature 24 BP-GLOBAL-AC-013 FR-008 one cell per criterion, PENDING blocks activation, and the backend operation vocabulary is carried unchanged by the generated TypeScript and Dart projections', () => {
    const criteria = Array.from(
      { length: 13 },
      (_, i) => `BP-GLOBAL-AC-${String(i + 1).padStart(3, '0')}`,
    );
    for (const [requirement, cells] of Object.entries(
      LOCALE_POLICY_APPLICABILITY,
    )) {
      expect(Object.keys(cells).sort()).toEqual(criteria);
      // Only the owner-settled BP-ACADEMIC-LEVEL-001 (signed receipt
      // OWNER-CELLS-FIRST-SCHOOL-20261218) is free of PENDING cells.
      const pending = Object.values(cells).includes('PENDING');
      expect({ requirement, pending }).toEqual({
        requirement,
        pending: ![
          'BP-ACADEMIC-LEVEL-001',
          'BP-JURISDICTION-PROFILE-PUBLISH-001',
          'BP-PRIVACY-LEGAL-HOLD-001',
        ].includes(requirement),
      });
      expect(requirementActivatable(requirement)).toBe(!pending);
    }
    for (const op of LOCALE_POLICY_OPERATIONS) {
      expect(LOCALE_POLICY_APPLICABILITY[op.requirement]).toBeDefined();
      expect(operationAdmitted(op.id)).toBe(false);
    }
    const controllers = moduleControllers(LocalePolicyModule);
    const paths = featureApiPaths(controllers);
    // 12 until BP-GLOBAL-AC-006 added the two school-date reads (level-structures/in-force,
    // subject-versions/in-force).
    // 15 with the SV-4 school list of published schema choices.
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
