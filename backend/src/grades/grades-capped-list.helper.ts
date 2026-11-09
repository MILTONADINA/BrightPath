import {
  createdAtCursorArgs,
  decodeCreatedAtCursor,
} from '../common/keyset-pagination.helper';

/**
 * Keyset window for a capped grades list (INV-TRUTH-022: page size <= 100).
 * `after` is the opaque cursor from the previous page's `meta.nextCursor`.
 */
export interface CappedListPage {
  limit?: number;
  after?: string;
}

export const CAPPED_LIST_MAX_LIMIT = 100;

/** Established envelope for capped grade-workflow lists (INV-TRUTH-004). */
export interface CappedListResult<T> {
  data: T[];
  meta: {
    total: number;
    limit: number;
    hasMore: boolean;
    nextCursor: string | null;
  };
}

/**
 * Prisma keyset args for one page. The caller reads `limit + 1` rows so
 * `toCursorPage` reports `hasMore` exactly, and pairs the read with a
 * `count()` on the same where for `meta.total`.
 */
export function cappedListWindow(page: CappedListPage = {}) {
  const limit = Math.min(
    Math.max(1, page.limit ?? CAPPED_LIST_MAX_LIMIT),
    CAPPED_LIST_MAX_LIMIT,
  );
  return {
    limit,
    take: limit + 1,
    cursorArgs: createdAtCursorArgs(decodeCreatedAtCursor(page.after)),
  };
}

/** Empty envelope for a caller with no resolvable tenant (legacy empty result). */
export function emptyCappedPage<T>(
  page: CappedListPage = {},
): CappedListResult<T> {
  return {
    data: [],
    meta: {
      total: 0,
      limit: cappedListWindow(page).limit,
      hasMore: false,
      nextCursor: null,
    },
  };
}
