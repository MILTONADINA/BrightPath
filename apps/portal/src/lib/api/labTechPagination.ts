import { backendApi } from './backendApi';

type Page<T> = {
  data: T[];
  meta?: { hasMore?: boolean };
};

/** Exhaust a bounded backend list while tolerating legacy bare-array unwraps. */
export async function fetchAllLabPages<T>(
  path: string,
  params: Record<string, unknown>,
  pageSize: number,
): Promise<T[]> {
  const all: T[] = [];
  for (let page = 1; page <= 100; page += 1) {
    const response = await backendApi.get<Page<T> | T[]>(path, {
      params: { ...params, page, limit: pageSize },
    });
    const payload = response.data;
    const rows = Array.isArray(payload) ? payload : payload?.data ?? [];
    all.push(...rows);
    const hasMore = Array.isArray(payload)
      ? rows.length >= pageSize
      : payload?.meta?.hasMore ?? rows.length >= pageSize;
    if (!hasMore) return all;
  }
  throw new Error('Lab list pagination exceeded the supported safety bound');
}
