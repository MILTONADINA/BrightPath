/**
 * Keyset lists arrive ordered by immutable id (API_DESIGN_SPEC section 1).
 * Display order is a client concern: sort the fully read rows here. The sort is
 * stable, so rows with equal keys keep the server's id order.
 */
export function sortRows<T>(
  rows: T[],
  key: (row: T) => string | null | undefined,
  direction: 'asc' | 'desc' = 'asc'
): T[] {
  const sign = direction === 'asc' ? 1 : -1;
  return [...rows].sort((a, b) => sign * (key(a) ?? '').localeCompare(key(b) ?? ''));
}

/** A numbered page cut from fully read rows, for page-numbered admin tables. */
export function pageOfRows<T>(rows: T[], page: number, limit: number) {
  const start = (page - 1) * limit;
  return {
    data: rows.slice(start, start + limit),
    meta: { total: rows.length, page, limit, hasMore: start + limit < rows.length },
  };
}
