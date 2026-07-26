/**
 * UTC month-bucket keys for trailing-N-month trend series.
 *
 * These keys must match what Postgres produces. The trend SQL groups with
 * `to_char(date_trunc('month', <col>), 'YYYY-MM')`, and Supabase runs UTC, so
 * the buckets are UTC months. The JS side was building them from LOCAL time:
 *
 *   const monthStart = new Date();
 *   monthStart.setMonth(monthStart.getMonth() - i, 1);
 *   monthStart.setHours(0, 0, 0, 0);          // local midnight on the 1st
 *   const key = monthStart.toISOString().slice(0, 7);   // ...rendered as UTC
 *
 * At any offset AHEAD of UTC, local midnight on the 1st is the previous day in
 * UTC, so the key came out one month early. At UTC+3 — East Africa, this
 * product's primary market — July is labelled "2026-06". Every bucket in the
 * series shifts back a month and NONE of them match the keys the database
 * returned, so every value in the trend renders as 0: the owner's enrolment and
 * revenue charts read flat-zero with no error anywhere.
 *
 * It happens to be correct on Vercel today only because that runtime is UTC.
 * That is a coincidence of deployment, not a property of the code, and it made
 * the existing unit test pass in Docker (UTC) while failing on a developer
 * machine in the very timezone the customers are in.
 *
 * Everything here is computed with the UTC accessors so the key depends on the
 * calendar month in UTC and nothing else.
 */

/** `YYYY-MM` for the UTC month `monthsAgo` months before `now`. */
export function utcMonthKey(now: Date, monthsAgo: number): string {
  const d = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - monthsAgo, 1),
  );
  return d.toISOString().slice(0, 7);
}

/** Start instant (UTC midnight, 1st) of the month `monthsAgo` months back. */
export function utcMonthStart(now: Date, monthsAgo: number): Date {
  return new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - monthsAgo, 1),
  );
}

/**
 * Oldest-first `YYYY-MM` keys for a trailing window ending in the current UTC
 * month, e.g. `count = 6` yields the last six months including this one.
 */
export function trailingUtcMonthKeys(now: Date, count: number): string[] {
  const keys: string[] = [];
  for (let i = count - 1; i >= 0; i--) keys.push(utcMonthKey(now, i));
  return keys;
}
