import { backendApi } from '../backend-api-client';
import { fetchAllRows } from '../pagination';

export function fetchAllFilteredAuditLogs<T>(
  filters: object,
  pageSize = 100
): Promise<T[]> {
  return fetchAllRows<T>((after) =>
    backendApi.get<T[]>('/platform/audit-logs/search', {
      params: {
        ...filters,
        limit: pageSize,
        ...(after ? { after } : {}),
      },
    })
  );
}
