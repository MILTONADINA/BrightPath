import { callerCursorArgs } from '../common/keyset-pagination.helper';

export const PAGE_MAX = 100;

/** Clamp a list page size to the platform ceiling (limit <= 100). */
export function pageSize(limit: number | undefined): number {
  return Math.min(Math.max(limit ?? 25, 1), PAGE_MAX);
}

export interface KeysetPage<T> {
  data: T[];
  next_cursor: string | null;
}

/** Keyset page ordered by id: reads limit + 1 rows to know whether more follow. */
export async function keysetPage<T extends { id: string }>(
  fetch: (page: {
    take: number;
    orderBy: { id: 'asc' };
    cursor?: { id: string };
    skip?: number;
  }) => Promise<T[]>,
  limit: number | undefined,
  after: string | undefined,
  rowState?: readonly string[],
): Promise<KeysetPage<T>> {
  const size = pageSize(limit);
  const rows = await fetch({
    take: size + 1,
    orderBy: { id: 'asc' },
    ...callerCursorArgs(after, rowState),
  });
  const data = rows.slice(0, size);
  return {
    data,
    next_cursor:
      rows.length > size ? (data[data.length - 1]?.id ?? null) : null,
  };
}
