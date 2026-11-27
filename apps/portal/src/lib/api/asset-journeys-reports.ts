/**
 * Feature 58 FR-010 / US-58.5 custody report wrapper over the NestJS journey
 * route GET /assets/reports/custody. Holder references only: identity fields
 * (names, emails, staff numbers) are never requested from this surface, and
 * the server denies them without the identity-view capability.
 *
 * The stock/lot/expiry/reservation/variance report depends on the Feature 59
 * movement ledger, which is absent; the server answers it as disabled, so
 * this surface never calls it and shows it as not available.
 */
import { backendApi } from './backendApi';
import {
  AFTERCARE_DEFAULT_LIMIT,
  AFTERCARE_MAX_LIMIT,
  AftercareContractError,
  type KeysetMeta,
  type RegisterState,
  type ReportQuery,
} from './asset-journeys-aftercare';

export type CustodyHolderSource = 'JOURNEY' | 'PROJECTION' | 'UNKNOWN_AT_AS_OF';
export interface CustodyHolderRef { type: 'staff' | 'user'; id: string }
export interface CustodyRow {
  id: string;
  state: RegisterState;
  location: string | null;
  custodyVersion: number;
  holderRef: CustodyHolderRef | null;
  holderSource: CustodyHolderSource;
  missing: string[];
}
export interface CustodyReport {
  cohort: { organizationId: string; asOf: string; total: number };
  completeness: { rowsWithMissingFields: number; sourceVersion: string; locationSource: string };
  data: CustodyRow[];
  meta: KeysetMeta;
}

/** Stock report dependency named by the server's ASSET.REPORT.DEPENDENCY_MISSING. */
export const STOCK_REPORT_DEPENDENCY = 'feature-59-asset-stock-model';

function custodyParams(q: ReportQuery): Record<string, string | number> {
  const raw = Math.trunc(q.limit ?? AFTERCARE_DEFAULT_LIMIT);
  return {
    organizationId: q.organizationId,
    limit: Math.min(Math.max(1, raw), AFTERCARE_MAX_LIMIT),
    ...(q.cursor ? { cursor: q.cursor } : {}),
    ...(q.asOf ? { asOf: q.asOf } : {}),
    ...(q.categoryId ? { categoryId: q.categoryId } : {}),
  };
}

export async function fetchCustodyReport(q: ReportQuery): Promise<CustodyReport> {
  const { data } = await backendApi.get<CustodyReport>('/assets/reports/custody', {
    params: custodyParams(q),
  });
  const meta = data?.meta as KeysetMeta | undefined;
  if (
    !Array.isArray(data?.data) ||
    typeof data.cohort?.total !== 'number' ||
    typeof data.completeness?.rowsWithMissingFields !== 'number' ||
    !meta ||
    typeof meta.limit !== 'number' ||
    typeof meta.hasMore !== 'boolean'
  ) {
    throw new AftercareContractError('Custody report');
  }
  return data;
}
