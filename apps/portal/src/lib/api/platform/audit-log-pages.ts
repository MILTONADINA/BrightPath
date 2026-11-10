import { backendApi } from '../backend-api-client';
import { fetchBoundedRows } from '../bounded-rows';

/**
 * Ceiling on audit rows materialised into the browser for one search
 * (INV-TRUTH-006).
 *
 * FR-002 (BP-AUDIT-SEARCH-001): the platform operator search is closed to the
 * control-plane resource types and returns metadata only (payload fields are
 * redacted server-side, `payload_redacted: true`). The unfiltered default
 * therefore means "all control-plane facts", never school content. The walk
 * still needs a ceiling the request cannot exceed. Above it the read fails
 * loudly and the operator narrows the search; it is never silently truncated.
 */
export const AUDIT_LOG_MAX_ROWS = 5000;

export function fetchAllFilteredAuditLogs<T>(
  filters: object,
  pageSize = 100
): Promise<T[]> {
  return fetchBoundedRows<T>(
    'The platform audit log search',
    AUDIT_LOG_MAX_ROWS,
    (after) =>
      backendApi.get<T[]>('/platform/audit-logs/search', {
        params: {
          ...filters,
          limit: pageSize,
          ...(after ? { after } : {}),
        },
      })
  );
}
