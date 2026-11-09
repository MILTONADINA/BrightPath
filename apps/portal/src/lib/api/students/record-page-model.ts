/**
 * Pure model of a bounded student record page (INV-TRUTH-004 / INV-TRUTH-022).
 * No HTTP client import here: hooks and components use it in isolation.
 */

export interface StudentRecordPageMeta {
  total: number;
  limit: number;
  hasMore: boolean;
  nextCursor: string | null;
}

export interface StudentRecordPage<T> {
  data: T[];
  meta: StudentRecordPageMeta;
}

export const EMPTY_RECORD_PAGE: StudentRecordPage<never> = {
  data: [],
  meta: { total: 0, limit: 100, hasMore: false, nextCursor: null },
};

/** `getNextPageParam` for react-query: the cursor of the next page, or undefined. */
export function nextRecordPageParam<T>(
  page: StudentRecordPage<T>,
): string | undefined {
  return page.meta.hasMore ? (page.meta.nextCursor ?? undefined) : undefined;
}

/** Every row loaded so far, across the pages react-query holds. */
export function flattenRecordPages<T>(
  pages: { pages: StudentRecordPage<T>[] } | undefined,
): T[] {
  return pages?.pages.flatMap((page) => page.data) ?? [];
}
