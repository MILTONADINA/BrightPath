import { backendApi } from './backendApi';
import { prodConsole } from '@/lib/production-logger';

/** Server page size ceiling (API_DESIGN_SPEC: at most 100 per page). */
const PAGE_LIMIT = 100;
/** Hard bound on pages walked: 10 x 100 = the 1000 rows these lists returned before keyset paging. */
const MAX_PAGES = 10;

interface KeysetEnvelope<T> {
  data?: T[];
  meta?: { hasMore?: boolean; nextCursor?: string | null };
}

export interface KeysetWalkResult<T> {
  rows: T[];
  /** True when the server still had rows the walk did not return (page bound, missing or repeated cursor). */
  truncated: boolean;
}

/**
 * Reads a backend keyset list (`{data, meta}`, forward `after` cursor) page by
 * page, de-duplicating by id, bounded to MAX_PAGES. A legacy bare array ends
 * the walk and keeps the rows already collected. Reports `truncated` instead
 * of silently dropping rows when the walk stops with more data on the server.
 * Request failures propagate.
 */
export async function fetchKeysetWalk<T extends { id: string }>(
  path: string,
  params: Record<string, unknown> = {},
): Promise<KeysetWalkResult<T>> {
  const rows = new Map<string, T>();
  const seenCursors = new Set<string>();
  let after: string | undefined;
  for (let page = 0; page < MAX_PAGES; page += 1) {
    const { data } = await backendApi.get<KeysetEnvelope<T> | T[]>(path, {
      params: { ...params, limit: PAGE_LIMIT, ...(after ? { after } : {}) },
    });
    if (Array.isArray(data)) {
      for (const row of data) rows.set(row.id, row);
      return { rows: [...rows.values()], truncated: false };
    }
    for (const row of data?.data ?? []) rows.set(row.id, row);
    if (!data?.meta?.hasMore) return { rows: [...rows.values()], truncated: false };
    const next = data.meta.nextCursor ?? undefined;
    // hasMore without a usable (new) cursor cannot be followed: stop, and say so.
    if (!next || seenCursors.has(next)) {
      return { rows: [...rows.values()], truncated: true };
    }
    seenCursors.add(next);
    after = next;
  }
  return { rows: [...rows.values()], truncated: true };
}

/** {@link fetchKeysetWalk} rows only; a truncated walk is logged, never silent. */
export async function fetchKeysetRows<T extends { id: string }>(
  path: string,
  params: Record<string, unknown> = {},
): Promise<T[]> {
  const { rows, truncated } = await fetchKeysetWalk<T>(path, params);
  if (truncated) {
    prodConsole.warn(`Keyset list ${path} truncated at ${rows.length} rows`);
  }
  return rows;
}
