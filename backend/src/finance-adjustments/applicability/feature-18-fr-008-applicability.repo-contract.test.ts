import {
  DART_PROJECTION_ROOT,
  TS_PROJECTION_ROOT,
  featureApiPaths,
  projectionMentions,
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
 * a backend catalogue. What is NOT: the row also requires the vocabulary to be
 * consumed unchanged by the generated TypeScript projection, and
 * packages/shared publishes no operation of this feature.
 */

describe('feature 18 FR-008 applicability and projections (unproven row, see the test title)', () => {
  it('feature 18 BP-GLOBAL-AC-013 FR-008 NOT_PROVEN (the generated TypeScript projection packages/shared carries no operation of this feature; the portal calls hand-written wrappers, and regenerating the projection is outside this backend lane): one cell per criterion, PENDING blocks activation, backend vocabulary; the TypeScript projection is absent', () => {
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
    const paths = featureApiPaths(moduleControllers(FinanceAdjustmentsModule));
    expect(paths.length).toBe(22);
    expect(projectionMentions(TS_PROJECTION_ROOT, paths)).toEqual([]);
    // The generated Dart projection carries every path; the TypeScript one none.
    expect(projectionMentions(DART_PROJECTION_ROOT, paths)).toEqual(paths);
  });
});
