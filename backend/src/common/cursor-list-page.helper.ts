/** Page-size ceiling for growing management lists (INV-TRUTH-022). */
export const CURSOR_LIST_MAX_LIMIT = 100;

/** Clamp a requested page size into 1..100; absent or invalid means the maximum. */
export function boundedCursorLimit(limit?: number): number {
  return Math.min(
    Math.max(1, Number(limit) || CURSOR_LIST_MAX_LIMIT),
    CURSOR_LIST_MAX_LIMIT,
  );
}

/** Envelope for a caller without a tenant: an authoritative empty page. */
export function emptyCursorPage(limit: number) {
  return {
    data: [] as unknown[],
    meta: { total: 0, limit, hasMore: false, nextCursor: null },
  };
}
