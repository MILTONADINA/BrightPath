import { backendApi } from '../backend-api-client';
import { fetchBoundedRows } from '../bounded-rows';

/**
 * Ceiling on audit rows materialised into the browser for one search
 * (INV-TRUTH-006).
 *
 * Every field of `SearchAuditLogsDto` is `@IsOptional()`, and
 * `buildAuditLogWhere` drops each falsy value — so the page's default
 * (unfiltered) mount produces `where = {}` over the tenant-independent,
 * never-pruned `audit_logs` table. "All of history" is the DEFAULT scope here,
 * not a widened one, so the exhaustive walk needs a ceiling the request cannot
 * exceed. Above it the read fails loudly and the operator narrows the search;
 * it is never silently truncated back into a wrong "complete" answer.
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
