/**
 * Continuation envelope returned by bounded list endpoints (INV-TRUTH-022).
 * `meta.total` is the population count, not the loaded page length.
 */
export interface BoundedPage<T> {
  data: T[];
  meta: {
    total: number;
    limit: number;
    hasMore: boolean;
    nextCursor: string | null;
  };
}
