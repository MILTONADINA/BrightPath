/**
 * INV-CONC-040 — a timestamp compare-and-set token is compared at the
 * precision the reader observed.
 *
 * Postgres `timestamptz(6)` stores microseconds (`now()`, `CURRENT_TIMESTAMP`
 * and the `set_updated_at` trigger all write them), but the driver hands the
 * application a JS `Date`, which holds milliseconds. An equality predicate
 * `updated_at = <that Date>` therefore matches no row for ~999 of every 1000
 * stored values, so every such compare-and-set "loses" with no concurrent
 * writer. The stored value the reader saw always lies in `[d, d + 1ms)`, so the
 * predicate is that window. Two writes inside the same millisecond are
 * indistinguishable; that is the inherent resolution of a timestamp token.
 */
export type TimestampVersionFilter = { gte: Date; lt: Date };

/** Prisma filter matching exactly the stored instant a reader observed as `version`. */
export function atTimestampVersion(
  version: Date | string,
): TimestampVersionFilter {
  const observed = new Date(version);
  if (Number.isNaN(observed.getTime())) {
    throw new TypeError('Timestamp version token is not a valid instant');
  }
  return { gte: observed, lt: new Date(observed.getTime() + 1) };
}

/** As atTimestampVersion, for a nullable column: a null token matches only NULL. */
export function atNullableTimestampVersion(
  version: Date | string | null | undefined,
): TimestampVersionFilter | null {
  return version == null ? null : atTimestampVersion(version);
}

/**
 * Whether a stored instant satisfies a version predicate, with the same
 * semantics the database applies: a window matches `gte <= stored < lt`, and a
 * plain Date matches only the identical instant.
 */
export function timestampMatchesVersion(
  stored: Date,
  condition: Date | TimestampVersionFilter,
): boolean {
  const at = stored.getTime();
  if (condition instanceof Date) return at === condition.getTime();
  return at >= condition.gte.getTime() && at < condition.lt.getTime();
}
