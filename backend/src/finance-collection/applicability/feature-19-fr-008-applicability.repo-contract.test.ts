import {
  DART_PROJECTION_ROOT,
  featureApiPaths,
  featureOperations,
  projectionMentions,
  tsProjectionProblems,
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
 * profile and a PENDING cell refuses activation. The operation vocabulary is
 * consumed unchanged by both generated projections: every operation of the
 * feature is in the generated TypeScript table (packages/shared) with the
 * method, path, tags and x-* vocabulary of backend/openapi.json, and its path
 * is in the generated Dart projection.
 */

describe('feature 19 FR-008 applicability and projections', () => {
  it('feature 19 BP-GLOBAL-AC-013 FR-008 one cell per criterion, PENDING blocks activation, and the backend operation vocabulary is carried unchanged by the generated TypeScript and Dart projections', () => {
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
    const controllers = moduleControllers(
      FinanceCollectionModule,
      FinanceLedgerModule,
      FinanceCollectionProviderModule,
    );
    const paths = featureApiPaths(controllers);
    // 30 = 25 + the five reads behind the fee screens' choices (finance/fee-choices/*).
    expect(paths.length).toBe(30);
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
