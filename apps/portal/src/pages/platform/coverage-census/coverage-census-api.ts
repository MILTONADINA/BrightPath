/**
 * Feature 61 FR-007 - platform-operator census read.
 *
 * GET /platform/coverage/census is not yet in the generated client, so it is
 * called through the portal backendApi transport (same-origin, authenticated,
 * envelope-unwrapping), like the other platform pages. The request carries
 * ONLY paging inputs: the backend rejects a profile, tenant or country field,
 * and this module never sends one. The shape mirrors
 * backend/src/platform/dto/full-platform-coverage.dto.ts.
 */
import { backendApi } from "@/lib/api/backendApi";

export const COVERAGE_CENSUS_PATH = "/platform/coverage/census";
export const COVERAGE_CENSUS_PAGE_SIZE = 25;
export const COVERAGE_CENSUS_MAX_PAGE_SIZE = 100;

export type CoverageGate = "OPEN" | "CLOSED";

export interface CoverageCensusCounts {
  unmapped_required_outcome: number;
  missing_country_institution_evidence: number;
  required_cells: number;
  evidenced_cells: number;
}

export interface CoverageCensusResponse {
  gate: CoverageGate;
  counts: CoverageCensusCounts;
  openReasons: string[];
  page: { next: string | null };
  evaluatedAt: string;
  registerDigest: string;
}

export async function fetchCoverageCensus(
  limit: number,
  cursor: string | null,
): Promise<CoverageCensusResponse> {
  const bounded = Math.min(Math.max(Math.trunc(limit), 1), COVERAGE_CENSUS_MAX_PAGE_SIZE);
  const params: Record<string, string | number> = { limit: bounded };
  if (cursor !== null) params.cursor = cursor;
  const { data } = await backendApi.get<CoverageCensusResponse>(COVERAGE_CENSUS_PATH, { params });
  return data;
}

/**
 * Codes that mean "this caller is not a platform operator / not signed in".
 * Denial is decided by the envelope code together with the status, never by
 * status alone: a 403 with another code (for example an MFA challenge) is not
 * shown as the operator-denied state.
 */
export const COVERAGE_DENIAL_CODES: ReadonlySet<string> = new Set([
  "UNAUTHORIZED",
  "FORBIDDEN",
  "AUTH.TOKEN.EXPIRED",
  "AUTH.TOKEN.INVALID",
  "AUTH.SESSION.EXPIRED",
  "AUTH.ROLE.INSUFFICIENT",
  "AUTH.TENANT.MISMATCH",
  "OPERATION.NOT_PERMITTED",
]);

export type CoverageCensusFailure = "denied" | "error";

function errorCodeOf(data: unknown): string | null {
  if (typeof data !== "object" || data === null) return null;
  const envelope = (data as { error?: unknown }).error;
  if (typeof envelope === "object" && envelope !== null) {
    const code = (envelope as { code?: unknown }).code;
    if (typeof code === "string") return code;
  }
  const legacy = (data as { code?: unknown }).code;
  return typeof legacy === "string" ? legacy : null;
}

export function classifyCoverageCensusError(error: unknown): CoverageCensusFailure {
  if (typeof error !== "object" || error === null) return "error";
  const response = (error as { response?: { status?: number; data?: unknown } }).response;
  const status = response?.status;
  if (status !== 401 && status !== 403) return "error";
  const code = errorCodeOf(response?.data);
  return code !== null && COVERAGE_DENIAL_CODES.has(code) ? "denied" : "error";
}
