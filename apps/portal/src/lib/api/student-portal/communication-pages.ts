import { backendApi } from '../backendApi';

interface NumberedPage<T> {
  data: T[];
  meta: {
    total: number;
    page: number;
    limit: number;
    hasMore: boolean;
  };
}

const PAGE_SIZE = 100;
const MAX_ROWS = 10_000;

/**
 * Materialise a bounded student feed without mistaking the first page for the
 * whole mailbox. Both backing endpoints have a stable created_at/id ordering.
 */
export async function fetchCompleteStudentFeed<T>(
  path: string,
  params: Record<string, string>,
): Promise<T[]> {
  const rows: T[] = [];
  let page = 1;

  while (rows.length < MAX_ROWS) {
    const response = await backendApi.get<NumberedPage<T>>(path, {
      params: { ...params, page, limit: PAGE_SIZE },
    });
    const envelope = response.data;
    if (!envelope || !Array.isArray(envelope.data) || !envelope.meta) {
      throw new Error('Student communication page contract is unavailable');
    }
    rows.push(...envelope.data);
    if (!envelope.meta.hasMore) {
      if (rows.length !== envelope.meta.total) {
        throw new Error('Student communication feed is incomplete');
      }
      return rows;
    }
    page += 1;
  }

  throw new Error('Student communication feed exceeds the safe materialisation limit');
}
