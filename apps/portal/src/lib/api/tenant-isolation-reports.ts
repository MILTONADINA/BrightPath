import { backendApi } from './backendApi';
import type { PageConsistency } from './tenant-isolation-audit';
import { TenantIsolationRequestError, clampPageLimit, toTenantIsolationError } from './tenant-isolation-errors';

/**
 * Feature 37 FR-011 / FR-012 (US-37.4). Typed wrapper over
 * GET /reports/:projection, mirroring
 * backend/src/reports/dto/tenant-isolation-report.dto.ts and the result
 * shapes built in report-projection.service.ts / network-projection.helper.ts.
 *
 * An unknown, unversioned or unauthorized projection answers the same
 * RESOURCE.NOT_FOUND, which this client maps to the neutral denied state.
 */
export type ReportStateLabel =
  | 'EMPTY'
  | 'LIVE'
  | 'SNAPSHOT'
  | 'CAPPED'
  | 'SOURCE_CHANGED'
  | 'SCOPE_CHANGED'
  | 'TIMED_OUT'
  | 'ESTIMATE';

export interface ReportConsistency {
  label: ReportStateLabel;
  labels: ReportStateLabel[];
  complete_exact_cohort: boolean;
  as_of: string;
  /** Server-authored plain statement of the state. */
  statement: string;
}

/** Decimal amounts arrive as strings and are never summed client-side. */
export interface CurrencyTotal {
  currency: string;
  amount: string;
  row_count: number;
}

export interface AttributedReportRow {
  id: string;
  source_organization_id: string;
  currency: string | null;
  amount: string | null;
  detail: Record<string, unknown>;
}

export interface SchoolRowCount {
  source_organization_id: string;
  row_count: number;
  /** Present only when the server computed complete per-school totals. */
  totals?: CurrencyTotal[];
}

export type ReportResult =
  | { shape: 'MINIMUM_AGGREGATE'; schools: SchoolRowCount[] }
  | { shape: 'NETWORK_PAGE'; rows: AttributedReportRow[] }
  | { shape: 'NETWORK'; rows: AttributedReportRow[]; schools: SchoolRowCount[]; totals: CurrencyTotal[] };

export interface ReportPageMeta {
  consistency: PageConsistency;
  complete_cohort: boolean;
  limit?: number;
  hasMore?: boolean;
  nextCursor?: string | null;
}

export interface ReportProjectionResponse {
  projection: string;
  version: string;
  rule_version: string;
  consistency: ReportConsistency;
  cohort: string;
  result: ReportResult;
  meta: ReportPageMeta;
}

const PROJECTION_NAME = /^[a-z][a-z0-9-]{1,63}$/;

/**
 * Projection names the portal links to: only one whose owning feature registers
 * a definition in the backend registry (report-projection.definitions.ts) with
 * a report_projection_versions row. No list endpoint exists, so the name is
 * added here with its definition. Never invent a name here.
 */
export const LINKED_REPORT_PROJECTIONS: readonly string[] = ['assessment-mean-scores'];

const REPORT_PROJECTION_TITLES: Readonly<Record<string, string>> = {
  'assessment-mean-scores': 'Mean scores',
};

/** The display name of a projection; the name itself (which comes from the address) when it has none. */
export function reportProjectionTitle(name: string): string {
  return Object.prototype.hasOwnProperty.call(REPORT_PROJECTION_TITLES, name) ? REPORT_PROJECTION_TITLES[name] : name;
}

export function reportProjectionPath(projection: string): string {
  return `/principal/reports/projections/${encodeURIComponent(projection)}`;
}

export function isValidProjectionName(name: string | undefined): name is string {
  // GET /reports/templates is the saved report template list, not a projection.
  return typeof name === 'string' && name !== 'templates' && PROJECTION_NAME.test(name);
}

export async function fetchReportProjection(
  projection: string,
  request: { cursor?: string | null; limit?: number } = {},
): Promise<ReportProjectionResponse> {
  if (!isValidProjectionName(projection)) {
    // Same neutral answer as an unknown projection: no existence hint.
    throw new TenantIsolationRequestError({ kind: 'DENIED', code: null, retryAfterSeconds: null });
  }
  const params: Record<string, string | number> = { limit: clampPageLimit(request.limit) };
  if (request.cursor) params.cursor = request.cursor;
  try {
    const { data } = await backendApi.get<ReportProjectionResponse>(
      `/reports/${encodeURIComponent(projection)}`,
      { params },
    );
    return data;
  } catch (error) {
    throw new TenantIsolationRequestError(toTenantIsolationError(error));
  }
}
