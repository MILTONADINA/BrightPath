import { backendApi } from './backendApi';
import { fetchAllRows, type PageMeta } from './pagination';

export function fetchCompleteOwnerDirectory<T>(url: string): Promise<T[]> {
  return fetchAllRows<T>(
    async (after) => {
      const response = await backendApi.get<T[] | { data: T[]; meta?: PageMeta }>(url, {
        params: { limit: 100, ...(after ? { after } : {}) },
      });
      const body = response.data;
      return Array.isArray(body)
        ? {
            data: body,
            meta: (response as typeof response & { meta?: PageMeta }).meta ?? { hasMore: false },
          }
        : { data: body.data, meta: body.meta };
    },
    { resource: 'Owner directory' }
  );
}
