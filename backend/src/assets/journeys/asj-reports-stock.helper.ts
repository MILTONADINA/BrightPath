import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';

/**
 * FR-010 stock/lot/expiry/reservation/variance report.
 *
 * The cohort needs the Feature 59 movement ledger (stock movements, lots,
 * expiry classes, reservations and count variances). No lot entity exists and
 * the ledger is absent, so the report stays disabled and deny-by-default: it
 * answers ASSET.REPORT.DEPENDENCY_MISSING naming the missing dependency and
 * makes no domain read. No lot model is invented here.
 */
export const STOCK_REPORT_DEPENDENCY = Object.freeze({
  feature: 'feature-59-asset-stock-model',
  missing: [
    'stock_movement_ledger',
    'stock_lots',
    'stock_expiry_classes',
    'stock_count_variances',
  ],
});

export function denyStockReport(): never {
  throw new DomainException(
    ErrorCode.ASSET_REPORT_DEPENDENCY_MISSING,
    'The stock report needs the Feature 59 movement ledger, which is not available.',
    {
      dependency: STOCK_REPORT_DEPENDENCY.feature,
      missing: [...STOCK_REPORT_DEPENDENCY.missing],
    },
  );
}
