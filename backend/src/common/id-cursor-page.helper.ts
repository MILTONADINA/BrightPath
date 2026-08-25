export function toIdCursorPage<T extends { id: string }>(
  rows: T[],
  limit: number,
  total: number,
) {
  const hasMore = rows.length > limit;
  const data = rows.slice(0, limit);
  return {
    data,
    meta: {
      total,
      limit,
      hasMore,
      nextCursor: hasMore ? (data.at(-1)?.id ?? null) : null,
    },
  };
}
