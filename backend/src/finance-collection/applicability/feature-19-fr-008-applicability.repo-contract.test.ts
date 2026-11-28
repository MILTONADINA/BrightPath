import {
  DART_PROJECTION_ROOT,
  TS_PROJECTION_ROOT,
  featureApiPaths,
  projectionMentions,
} from '../../common/testing/feature-projection-scan.spec-helper';
import { moduleControllers } from '../../common/testing/feature-route-dto-census.spec-helper';
import { FinanceCollectionModule } from '../finance-collection.module';
import { FinanceLedgerModule } from '../ledger/finance-ledger.module';
import { FinanceCollectionProviderModule } from '../provider/finance-collection-provider.module';
import {
  FINANCE_COLLECTION_APPLICABILITY,
  GLOBAL_ACCEPTANCE_CRITERIA,
  financeCollectionApplicabilityDecision,
} from './finance-collection-applicability.register';

/**
 * Feature 19 FR-008 (BP-GLOBAL-AC-013). What IS true: each owned row carries
 * exactly one APPLIES/PENDING cell per global criterion under one register
 * profile and a PENDING cell refuses activation. What is NOT: the row also
 * requires the vocabulary to be consumed unchanged by the generated TypeScript
 * projection, and packages/shared publishes no operation of this feature.
 */

describe('feature 19 FR-008 applicability and projections (unproven row, see the test title)', () => {
  it('feature 19 BP-GLOBAL-AC-013 FR-008 NOT_PROVEN (the generated TypeScript projection packages/shared carries no operation of this feature; the portal calls hand-written wrappers, and regenerating the projection is outside this backend lane): one cell per criterion, PENDING blocks activation, backend vocabulary; the TypeScript projection is absent', () => {
    const rows = Object.entries(FINANCE_COLLECTION_APPLICABILITY);
    expect(rows.length).toBe(16);
    for (const [id, row] of rows) {
      expect(Object.keys(row.cells).sort()).toEqual(
        [...GLOBAL_ACCEPTANCE_CRITERIA].sort(),
      );
      expect(typeof row.profile).toBe('string');
      expect(financeCollectionApplicabilityDecision(id).activatable).toBe(
        false,
      );
    }
    const paths = featureApiPaths(
      moduleControllers(
        FinanceCollectionModule,
        FinanceLedgerModule,
        FinanceCollectionProviderModule,
      ),
    );
    expect(paths.length).toBe(25);
    expect(projectionMentions(TS_PROJECTION_ROOT, paths)).toEqual([]);
    // The generated Dart projection carries every path; the TypeScript one none.
    expect(projectionMentions(DART_PROJECTION_ROOT, paths)).toEqual(paths);
  });
});
