import { assertReportFieldsAuthorized } from './asj-reports-identity.helper';
import { denyStockReport } from './asj-reports-stock.helper';
import type { AssetJourneyReportQueryDto } from './dto/asj-reports.dto';

/** FR-010 stock route body: identity fields deny first, then the dependency denial. */
export function denyStockReportRoute(query: AssetJourneyReportQueryDto): never {
  assertReportFieldsAuthorized(query.fields);
  return denyStockReport();
}
