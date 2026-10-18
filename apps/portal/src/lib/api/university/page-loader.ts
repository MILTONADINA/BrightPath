import { backendApi } from '../backendApi';
import { fetchAllRows } from '../pagination';

interface UniversityPage<T> {
  items: T[];
  pageInfo: { hasMore: boolean; nextCursor: string | null; total: number };
}

export async function fetchAllUniversityPages<T>(path: string): Promise<T[]> {
  return fetchAllRows<T>(async (cursor) => {
    const response = await backendApi.get<UniversityPage<T>>(path, {
      params: { limit: 100, ...(cursor && { cursor }) },
    });
    return {
      data: response.data.items,
      meta: {
        hasMore: response.data.pageInfo.hasMore,
        nextCursor: response.data.pageInfo.nextCursor,
        total: response.data.pageInfo.total,
      },
    };
  }, { resource: `University list ${path}` });
}
