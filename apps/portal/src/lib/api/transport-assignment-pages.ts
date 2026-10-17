import { backendApi } from './backendApi';
import { fetchAllNumberedRows, type PageResponse } from './pagination';

type AssignmentFilters = { routeId?: string; studentId?: string };

/** Exhaust the numbered-page GET /transport/assignments (max 100 per page). */
export function fetchAllTransportAssignmentRows<T>(
  filters: AssignmentFilters = {},
): Promise<T[]> {
  return fetchAllNumberedRows<T>(
    async (page) => {
      const response = await backendApi.get<unknown>('/transport/assignments', {
        params: { ...filters, page, limit: 100 },
      });
      return response as PageResponse<T[]>;
    },
    { resource: 'Transport assignments' },
  );
}
