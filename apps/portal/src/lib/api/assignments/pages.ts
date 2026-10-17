import { backendApi } from '../backendApi';
import { fetchAllRows, type PageMeta } from '../pagination';

export interface AssignmentPageFilters {
  courseId?: string;
  classId?: string;
  termId?: string;
  status?: string;
}

/** Exhaust the bounded canonical assignment register without losing its cursor. */
export function fetchCompleteAssignments<T>(filters: AssignmentPageFilters = {}): Promise<T[]> {
  return fetchAllRows<T>(
    async (after) => {
      const response = await backendApi.get<T[] | { data: T[]; meta?: PageMeta }>('/assignments', {
        params: { ...filters, limit: 100, ...(after ? { after } : {}) },
      });
      const body = response.data;
      return Array.isArray(body)
        ? { data: body, meta: (response as typeof response & { meta?: PageMeta }).meta }
        : { data: body.data, meta: body.meta };
    },
    { resource: 'Assignments' }
  );
}
