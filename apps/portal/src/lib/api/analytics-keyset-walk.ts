import { backendApi } from './backendApi';

/** Server page size ceiling (API_DESIGN_SPEC: at most 100 per page). */
const PAGE_LIMIT = 100;
/** Hard bound on pages walked: 10 x 100 = the 1000 rows these lists returned before keyset paging. */
const MAX_PAGES = 10;

interface KeysetEnvelope<T> {
  data?: T[];
  meta?: { hasMore?: boolean; nextCursor?: string | null };
}

/**
 * Reads a backend keyset list (`{data, meta}`, forward `after` cursor) page by
 * page, de-duplicating by id, bounded to MAX_PAGES. A legacy bare array is
 * returned as-is. Request failures propagate.
 */
export async function fetchKeysetRows<T extends { id: string }>(
  path: string,
  params: Record<string, unknown> = {},
): Promise<T[]> {
  const rows = new Map<string, T>();
  let after: string | undefined;
  for (let page = 0; page < MAX_PAGES; page += 1) {
    const { data } = await backendApi.get<KeysetEnvelope<T> | T[]>(path, {
      params: { ...params, limit: PAGE_LIMIT, ...(after ? { after } : {}) },
    });
    if (Array.isArray(data)) return data;
    for (const row of data?.data ?? []) rows.set(row.id, row);
    after = data?.meta?.hasMore ? (data.meta.nextCursor ?? undefined) : undefined;
    if (!after) break;
  }
  return [...rows.values()];
}
