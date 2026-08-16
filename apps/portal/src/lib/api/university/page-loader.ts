import { backendApi } from '../backendApi';

interface UniversityPage<T> {
  items: T[];
  pageInfo: { hasMore: boolean; nextCursor: string | null; total: number };
}

export async function fetchAllUniversityPages<T>(path: string): Promise<T[]> {
  const items: T[] = [];
  let cursor: string | undefined;
  do {
    const response = await backendApi.get<UniversityPage<T>>(path, {
      params: { limit: 100, ...(cursor && { cursor }) },
    });
    items.push(...response.data.items);
    if (response.data.pageInfo.hasMore && !response.data.pageInfo.nextCursor) {
      throw new Error('University page metadata omitted its continuation cursor');
    }
    cursor = response.data.pageInfo.hasMore
      ? response.data.pageInfo.nextCursor ?? undefined
      : undefined;
  } while (cursor);
  return items;
}
