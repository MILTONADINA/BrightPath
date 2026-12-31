import type { TvetAccommodationPageQueryDto } from '../dto/tvet-accommodation-request.dto';

/** Keyset page by id: one extra row says whether another page exists. */
export function accommodationPageArgs(query: TvetAccommodationPageQueryDto) {
  const limit = query.limit ?? 25;
  return {
    limit,
    after: query.cursor ? { id: { gt: query.cursor } } : {},
    orderBy: { id: 'asc' as const },
    take: limit + 1,
  };
}

export function accommodationPage<R extends { id: string }, V>(
  rows: R[],
  limit: number,
  view: (row: R) => V,
) {
  const hasMore = rows.length > limit;
  const kept = rows.slice(0, limit);
  return {
    data: kept.map(view),
    pagination: 'LIVE_KEYSET' as const,
    meta: {
      limit,
      hasMore,
      nextCursor: hasMore ? kept[kept.length - 1].id : null,
    },
  };
}
