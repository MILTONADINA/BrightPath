import { toIdCursorPage } from '../common/id-cursor-page.helper';
import { PaginationQueryDto } from '../common/dto/pagination.dto';

/** Hard ceiling shared with PaginationQueryDto (API_DESIGN_SPEC §1). */
export const ACADEMIC_PAGE_MAX = 100;

interface IdPageSource<Row extends { id: string }, Where extends object> {
  where: Where;
  query?: Pick<PaginationQueryDto, 'limit' | 'after'>;
  find: (args: {
    where: Where & { id?: { gt: string } };
    orderBy: { id: 'asc' };
    take: number;
  }) => Promise<Row[]>;
  count: (where: Where) => Promise<number>;
}

/**
 * Keyset page over the immutable `id` tuple (LIVE_KEYSET): `limit + 1` rows
 * strictly after the `after` cursor, `{ data, meta }` envelope via the shared
 * toIdCursorPage helper. `where` must already carry tenant/school scope; the
 * count ignores the cursor so `meta.total` is the whole authorised set.
 */
export async function findAcademicIdPage<
  Row extends { id: string },
  Where extends object,
>({ where, query, find, count }: IdPageSource<Row, Where>) {
  const limit = Math.min(Math.max(query?.limit ?? 25, 1), ACADEMIC_PAGE_MAX);
  const [rows, total] = await Promise.all([
    find({
      where: { ...where, ...(query?.after ? { id: { gt: query.after } } : {}) },
      orderBy: { id: 'asc' },
      take: limit + 1,
    }),
    count(where),
  ]);
  return toIdCursorPage(rows, limit, total);
}

/** Empty envelope for callers with no tenant (no rows, nothing to page). */
export function emptyAcademicPage<T>(
  query?: Pick<PaginationQueryDto, 'limit'>,
) {
  return {
    data: [] as T[],
    meta: {
      total: 0,
      limit: Math.min(Math.max(query?.limit ?? 25, 1), ACADEMIC_PAGE_MAX),
      hasMore: false,
      nextCursor: null,
    },
  };
}
