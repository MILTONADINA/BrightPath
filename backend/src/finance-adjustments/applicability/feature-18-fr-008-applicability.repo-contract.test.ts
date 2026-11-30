import {
  DART_PROJECTION_ROOT,
  featureApiPaths,
  featureOperations,
  projectionMentions,
  tsProjectionProblems,
} from '../../common/testing/feature-projection-scan.spec-helper';
import { moduleControllers } from '../../common/testing/feature-route-dto-census.spec-helper';
import { FinanceAdjustmentsModule } from '../finance-adjustments.module';
import { FINANCE_ADJUSTMENTS_OPERATIONS } from '../finance-adjustments.catalogue';
import {
  FINANCE_ADJUSTMENTS_APPLICABILITY,
  GLOBAL_ACCEPTANCE_CRITERIA,
  financeAdjustmentsApplicabilityDecision,
} from './finance-adjustments-applicability.register';

/**
 * Feature 18 FR-008 (BP-GLOBAL-AC-013). What IS true: each owned row carries
 * exactly one APPLIES/PENDING cell per global criterion under one register
 * profile, a PENDING cell refuses activation, and the operation vocabulary is
 * a backend catalogue. The operation vocabulary is consumed unchanged by both
 * generated projections: every operation of the feature is in the generated
 * TypeScript table (packages/shared) with the method, path, tags and x-*
 * vocabulary of backend/openapi.json, and its path is in the generated Dart
 * projection.
 */

describe('feature 18 FR-008 applicability and projections', () => {
  it('feature 18 BP-GLOBAL-AC-013 FR-008 one cell per criterion, PENDING blocks activation, and the backend operation vocabulary is carried unchanged by the generated TypeScript and Dart projections', () => {
    const rows = Object.entries(FINANCE_ADJUSTMENTS_APPLICABILITY);
    expect(rows.length).toBe(3);
    for (const [id, row] of rows) {
      expect(Object.keys(row.cells).sort()).toEqual(
        [...GLOBAL_ACCEPTANCE_CRITERIA].sort(),
      );
      expect(row.profile).toBe('PILOT_TEMPLATE_UNAPPROVED');
      expect(financeAdjustmentsApplicabilityDecision(id)).toMatchObject({
        activatable: false,
        refusal: 'PENDING_CELL',
      });
    }
    expect(FINANCE_ADJUSTMENTS_OPERATIONS.length).toBeGreaterThan(0);
    const controllers = moduleControllers(FinanceAdjustmentsModule);
    const paths = featureApiPaths(controllers);
    // 22 + 6 (batch 40): plan-agreement referral create/revoke/read, sponsorship create/revoke, sponsor credits.
    expect(paths.length).toBe(28);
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
