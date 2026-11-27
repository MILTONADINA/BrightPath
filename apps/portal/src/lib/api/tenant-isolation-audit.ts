import { backendApi } from './backendApi';
import { TenantIsolationRequestError, clampPageLimit, toTenantIsolationError } from './tenant-isolation-errors';

/**
 * Feature 37 FR-001 / FR-002 / FR-008 / FR-009 (US-37.1). Typed wrappers over
 * GET /audit/search and POST /audit/search/snapshots that mirror
 * backend/src/audit/dto/tenant-isolation-audit-search.dto.ts. Written against
 * backendApi because backend/openapi.json was not regenerated for these routes.
 *
 * Scope is server-derived: a school administrator sees their own school; the
 * platform operator sees only the closed control-plane allowlist
 * (CONTROL_PLANE_AUDIT_RESOURCE_TYPES). `tenant_id` is an operator-only
 * filter; the backend ignores it for school administrators.
 */
export type PageConsistency = 'LIVE_KEYSET' | 'SNAPSHOT' | 'STATIC_BOUNDED';

/** Metadata only; the backend never returns a payload on these routes. */
export interface AuditFact {
  id: string;
  tenant_id: string;
  school_id: string | null;
  user_id: string | null;
  action: string;
  resource_type: string;
  resource_id: string | null;
  status: string;
  created_at: string;
}

export interface AuditPageCohort {
  total: number;
  as_of: string;
  snapshot_id: string;
}

export interface AuditPageMeta {
  consistency: PageConsistency;
  limit: number;
  hasMore: boolean;
  nextCursor: string | null;
  cohort?: AuditPageCohort;
  complete_cohort: boolean;
  integrity: 'VERIFIED' | 'UNVERIFIED';
}

export interface AuditSearchPage {
  data: AuditFact[];
  meta: AuditPageMeta;
}

export interface AuditSearchFilters {
  actor_id?: string;
  action?: string;
  entity_type?: string;
  entity_id?: string;
  created_from?: string;
  created_to?: string;
  school_id?: string;
  /** Platform operator only. */
  tenant_id?: string;
}

export interface AuditSnapshot {
  id: string;
  scope_kind: 'SCHOOL' | 'PLATFORM_CONTROL_PLANE';
  as_of: string;
  expires_at: string;
  cohort_count: number;
}

export interface AuditPageRequest {
  cursor?: string | null;
  limit?: number;
  snapshotId?: string | null;
}

/**
 * The operator's closed control-plane resource types, mirrored from
 * backend/src/audit/audit-search.constants.ts for the filter control only;
 * the backend predicate is the authority.
 */
export const CONTROL_PLANE_AUDIT_RESOURCE_TYPES = ['Tenant', 'SubscriptionPlan', 'entitlement'] as const;

function compactFilters(filters: AuditSearchFilters): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(filters)) {
    const trimmed = typeof value === 'string' ? value.trim() : '';
    if (trimmed) out[key] = trimmed;
  }
  return out;
}

export async function searchTenantIsolationAudit(
  filters: AuditSearchFilters,
  request: AuditPageRequest = {},
): Promise<AuditSearchPage> {
  const params: Record<string, string | number> = {
    // With a snapshot the snapshot's own filters apply (backend contract).
    ...(request.snapshotId ? {} : compactFilters(filters)),
    limit: clampPageLimit(request.limit),
  };
  if (request.cursor) params.cursor = request.cursor;
  if (request.snapshotId) params.snapshot_id = request.snapshotId;
  try {
    const { data } = await backendApi.get<AuditSearchPage>('/audit/search', { params });
    return data;
  } catch (error) {
    throw new TenantIsolationRequestError(toTenantIsolationError(error));
  }
}

/**
 * Create a snapshot bound to the caller, scope, filters, order and expiry.
 * `intentId` is generated once per user action and reused on retry, so a
 * retried request returns the same snapshot (idempotent by intent_id).
 */
export async function createTenantIsolationAuditSnapshot(
  filters: AuditSearchFilters,
  intentId: string,
): Promise<AuditSnapshot> {
  try {
    const { data } = await backendApi.post<AuditSnapshot>(
      '/audit/search/snapshots',
      { ...compactFilters(filters), intent_id: intentId },
      { headers: { 'Idempotency-Key': intentId } },
    );
    return data;
  } catch (error) {
    throw new TenantIsolationRequestError(toTenantIsolationError(error));
  }
}

/**
 * Read every page of one snapshot (100 per page). The traversal is accepted
 * as complete only when the row count equals the snapshot's cohort_count;
 * an expired or drifted snapshot surfaces PAGE.SNAPSHOT.EXPIRED and no rows
 * are returned (no partial export). Pages are bounded by cohort_count.
 */
export async function readCompleteAuditSnapshot(snapshot: AuditSnapshot): Promise<AuditFact[]> {
  const rows: AuditFact[] = [];
  const maxPages = Math.ceil(snapshot.cohort_count / 100) + 1;
  let cursor: string | null = null;
  for (let page = 0; page < maxPages; page += 1) {
    const result = await searchTenantIsolationAudit({}, { snapshotId: snapshot.id, cursor, limit: 100 });
    rows.push(...result.data);
    if (!result.meta.hasMore || !result.meta.nextCursor) break;
    cursor = result.meta.nextCursor;
  }
  if (rows.length !== snapshot.cohort_count) {
    throw new TenantIsolationRequestError({ kind: 'SNAPSHOT_EXPIRED', code: null, retryAfterSeconds: null });
  }
  return rows;
}
