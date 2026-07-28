import { Prisma } from '@prisma/client';

/**
 * Deterministic ordering for an alumnus's employment history.
 *
 * `alumni_employment.start_date` is `DateTime? @db.Date` — NULLABLE — and
 * Postgres sorts NULLs **FIRST** on `ORDER BY ... DESC`. A bare
 * `orderBy: { start_date: 'desc' }` therefore puts a row with no start date
 * ahead of every dated one, which breaks both alumni read paths differently:
 *
 *  - The LIST route pairs the ordering with `take: 1`, so the undated row is the
 *    ONLY employment row sent, and the directory shows the wrong employer with
 *    nothing to fall back to.
 *  - The DETAIL route sends every row, but the portal's `pickEmployment`
 *    (apps/portal/src/lib/api/alumni-mapper.ts) does
 *    `rows.find(r => r.is_current) ?? rows[0]` — so whenever no job is flagged
 *    current, `rows[0]` is again the undated one.
 *
 * Ordering by the current-job flag first makes the common case explicit rather
 * than incidental, and `nulls: 'last'` makes the fallback the most recent job
 * that actually has a date. Shared so the two routes cannot drift apart.
 */
export const ALUMNI_EMPLOYMENT_ORDER: Prisma.alumni_employmentOrderByWithRelationInput[] =
  [{ is_current: 'desc' }, { start_date: { sort: 'desc', nulls: 'last' } }];
