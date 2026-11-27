import {
  decodeCreatedAtCursor,
  encodeCreatedAtCursor,
  type CreatedAtCursor,
} from '../common/keyset-pagination.helper';
import { ANALYTICS_DEFAULT_PAGE_SIZE } from './dto/analytics-page-query.dto';

export interface KeysetPageMeta {
  limit: number;
  hasMore: boolean;
  nextCursor: string | null;
}

export interface KeysetPage<T> {
  data: T[];
  meta: KeysetPageMeta;
}

type CursorRow = { id: string; created_at: Date | string | null };

/** Validated page size and decoded cursor; `after` is untrusted input. */
export function keysetWindow(query?: { limit?: number; after?: string }): {
  limit: number;
  cursor: CreatedAtCursor | null;
  take: number;
} {
  const limit = query?.limit ?? ANALYTICS_DEFAULT_PAGE_SIZE;
  return {
    limit,
    cursor: decodeCreatedAtCursor(query?.after),
    take: limit + 1,
  };
}

/** Empty `{data, meta}` page for a caller without a tenant. */
export function emptyKeysetPage<T>(query?: { limit?: number }): KeysetPage<T> {
  return {
    data: [],
    meta: {
      limit: query?.limit ?? ANALYTICS_DEFAULT_PAGE_SIZE,
      hasMore: false,
      nextCursor: null,
    },
  };
}

/**
 * Page over rows fetched with `take: limit + 1`. The cursor names the last
 * returned row; the next request resumes strictly after it.
 */
export function keysetPage<R, T extends CursorRow>(
  rows: T[],
  limit: number,
  present: (row: T) => R,
): KeysetPage<R> {
  const hasMore = rows.length > limit;
  const kept = hasMore ? rows.slice(0, limit) : rows;
  const last = kept[kept.length - 1];
  return {
    data: kept.map(present),
    meta: {
      limit,
      hasMore,
      nextCursor: hasMore && last ? encodeCreatedAtCursor(last) : null,
    },
  };
}
