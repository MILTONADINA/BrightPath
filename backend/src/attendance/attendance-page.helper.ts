/** Cursor page: at most `limit` items, plus the cursor for the next page. */
export interface CursorPage<T> {
  pagination: 'LIVE_KEYSET';
  paging_mode: 'LIVE_KEYSET';
  data: T[];
  meta: { limit: number; hasMore: boolean; nextCursor: string | null };
}

/**
 * Trim a `limit + 1` probe result to one page. The probe row proves a next page
 * exists without a COUNT query; the cursor is the key of the last returned item.
 */
export function pageOf<T>(
  probed: T[],
  limit: number,
  cursorOf: (item: T) => string,
): CursorPage<T> {
  const hasMore = probed.length > limit;
  const data = hasMore ? probed.slice(0, limit) : probed;
  return {
    pagination: 'LIVE_KEYSET',
    paging_mode: 'LIVE_KEYSET',
    data,
    meta: {
      limit,
      hasMore,
      nextCursor: hasMore ? cursorOf(data[data.length - 1]) : null,
    },
  };
}
