import { PrismaService } from '../prisma/prisma.service';

type TenantTimezoneReader = Pick<PrismaService, 'tenants'>;
import { isValidIanaTimezone } from './decorators/is-iana-timezone.decorator';

/**
 * Resolve a tenant's IANA timezone from organizations.timezone (schema default
 * 'Africa/Nairobi'), falling back to 'UTC' when no organization row exists.
 *
 * Use this for any weekday / day-boundary computation. The backend runs on
 * Vercel (UTC), so `new Date().toLocaleDateString('en-US', { weekday })` without
 * a timeZone yields the SERVER day — which near midnight is the wrong day for
 * African tenants (UTC-1..+4) and mis-reports the high-frequency native
 * attendance/timetable workflow. Pass the result as `{ timeZone }`.
 */
export async function resolveTenantTimezone(
  prisma: TenantTimezoneReader,
  tenantId: string,
): Promise<string> {
  const tenant = await prisma.tenants.findUnique({
    where: { id: tenantId },
    select: { timezone: true },
  });
  // Normalize/validate here so every consumer is protected in one place: a
  // pre-existing bad value (e.g. 'Foo/Bar' persisted before DTO validation)
  // can't reach `new Intl.DateTimeFormat({ timeZone })` and throw a RangeError.
  return isValidIanaTimezone(tenant?.timezone) ? tenant.timezone : 'UTC';
}

/**
 * Compute the UTC instant for the START of "today" in the given tenant IANA
 * timezone. The backend runs on Vercel (UTC), so `new Date(); setHours(0,0,0,0)`
 * yields the UTC midnight — which for an EAT (UTC+3) tenant points at 03:00
 * local and, near local midnight, mis-buckets a day's rows by one.
 *
 * We read the tenant-local calendar date (Y-M-D) for `now` via
 * Intl.DateTimeFormat, then derive the tenant's current UTC offset by diffing
 * the wall-clock the tenant sees from the real UTC instant, and subtract it to
 * recover the UTC instant of local-midnight. Falls back to plain UTC midnight
 * if the timezone is invalid/unavailable.
 */
export function tenantDayStartUtc(tz: string, now: Date = new Date()): Date {
  try {
    const { y, mo, d, offsetMs } = tenantWallClock(tz, now);
    // Local midnight (same Y-M-D, 00:00:00) as a UTC instant, then shift back
    // by the offset to land on the true UTC moment of tenant-local midnight.
    return new Date(utcMillis(y, mo - 1, d, 0, 0, 0) - offsetMs);
  } catch {
    const fallback = new Date(now);
    fallback.setUTCHours(0, 0, 0, 0);
    return fallback;
  }
}

/** The tenant's wall clock at `at`, plus the UTC offset in force there then. */
interface TenantWallClock {
  y: number;
  mo: number;
  d: number;
  h: number;
  mi: number;
  s: number;
  /** The wall clock the tenant sees, expressed as if it were UTC. */
  asUtc: number;
  /** (tenant wall clock - real UTC). For UTC+3 this is +3h. */
  offsetMs: number;
}

/**
 * Single place that turns an instant into a tenant wall clock + UTC offset.
 * Extracted from `tenantDayStartUtc` so `tenantWallClockToUtc` reuses exactly
 * the same offset derivation instead of duplicating it (INV-CONTRACT-006 — a
 * rule implemented once). Throws (RangeError) on an unusable timezone; callers
 * decide the fallback.
 */
function tenantWallClock(tz: string, at: Date): TenantWallClock {
  const fmt = new Intl.DateTimeFormat('en-US', {
    timeZone: tz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });
  const parts = fmt.formatToParts(at);
  const get = (type: string) =>
    Number(parts.find((p) => p.type === type)?.value);
  const y = get('year');
  const mo = get('month');
  const d = get('day');
  let h = get('hour');
  if (h === 24) h = 0; // some engines emit '24' for midnight
  const mi = get('minute');
  const s = get('second');
  const asUtc = utcMillis(y, mo - 1, d, h, mi, s);
  return { y, mo, d, h, mi, s, asUtc, offsetMs: asUtc - at.getTime() };
}

/**
 * An OFFSET-LESS local date-time — what `<input type="datetime-local">` emits
 * and what `@IsDateString()` (validator.js `isISO8601`) happily accepts.
 * Anything with a trailing `Z` or `±HH:MM` deliberately does NOT match: that
 * string already names an instant and must be honoured as written.
 */
const OFFSETLESS_LOCAL_DATETIME =
  /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::(\d{2}))?(?:\.\d{1,9})?$/;

/**
 * R120-25 — INV-TIME-001. Convert a naive wall-clock string ("2026-09-01T15:30")
 * into the UTC instant it denotes IN THE TENANT'S ZONE, for writing to a
 * `@db.Timestamptz` column.
 *
 * ECMAScript interprets a date-TIME form with no offset in the RUNTIME's local
 * zone. The backend runs on Vercel (UTC), so `new Date('2026-09-01T15:30')`
 * silently becomes 15:30Z — a Nairobi (UTC+3) coach who types 15:30 gets a
 * fixture stored at 18:30 local, and a 21:30 entry lands on the FOLLOWING
 * calendar day. The device zone is not the answer either: INV-TIME-001 forbids
 * deriving the day from the device, so a travelling admin would enter a
 * different instant for the same kickoff. The tenant's configured IANA zone is
 * the only authority.
 *
 * Two passes: the first resolves the offset in force at the approximate
 * instant, the second re-resolves it at that instant so a wall clock on the
 * far side of a DST transition lands on the correct offset. A string that is
 * already absolute (or is not a date-time at all) is passed through to
 * `new Date` unchanged.
 */
export function tenantWallClockToUtc(tz: string, value: string): Date {
  const m = OFFSETLESS_LOCAL_DATETIME.exec(value.trim());
  if (!m) return new Date(value);
  const asUtc = utcMillis(
    Number(m[1]),
    Number(m[2]) - 1,
    Number(m[3]),
    Number(m[4]),
    Number(m[5]),
    m[6] ? Number(m[6]) : 0,
  );
  try {
    const firstPass = asUtc - tenantWallClock(tz, new Date(asUtc)).offsetMs;
    return new Date(asUtc - tenantWallClock(tz, new Date(firstPass)).offsetMs);
  } catch {
    // Unusable zone: treat the wall clock as UTC, which is what the old code
    // did on Vercel anyway — never throw a RangeError out of a write path.
    return new Date(asUtc);
  }
}

/**
 * Epoch ms of a UTC wall-clock instant; `mo0` is zero-based like Date.UTC.
 * setUTCFullYear, not Date.UTC: Date.UTC maps years 0-99 to 1900-1999, which
 * shifted every tenant calendar bound in those years by 1900 years.
 */
function utcMillis(
  y: number,
  mo0: number,
  d: number,
  h = 0,
  mi = 0,
  s = 0,
): number {
  const date = new Date(0);
  date.setUTCFullYear(y, mo0, d);
  date.setUTCHours(h, mi, s, 0);
  return date.getTime();
}

function parseCalendarDay(
  value: string,
  label: string,
): {
  year: number;
  month: number;
  day: number;
} {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) throw new RangeError(`${label} must be a valid YYYY-MM-DD date`);
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const parsed = new Date(0);
  // setUTCFullYear, not Date.UTC: Date.UTC maps years 0-99 to 1900-1999.
  parsed.setUTCFullYear(year, month - 1, day);
  if (
    year < 1 ||
    parsed.getUTCFullYear() !== year ||
    parsed.getUTCMonth() !== month - 1 ||
    parsed.getUTCDate() !== day
  ) {
    throw new RangeError(`${label} must be a valid YYYY-MM-DD date`);
  }
  return { year, month, day };
}

function nextCalendarDay(value: string): string {
  const { year, month, day } = parseCalendarDay(value, 'end_date');
  const next = new Date(0);
  next.setUTCFullYear(year, month - 1, day + 1);
  return [
    String(next.getUTCFullYear()).padStart(4, '0'),
    String(next.getUTCMonth() + 1).padStart(2, '0'),
    String(next.getUTCDate()).padStart(2, '0'),
  ].join('-');
}

/**
 * Convert inclusive tenant-local report days into a half-open Timestamptz
 * range. `lt` is the next tenant midnight, not `23:59:59.999`, so database
 * timestamps with sub-millisecond precision cannot leak out of the last day.
 */
export async function tenantLocalDateInstantRange(
  prisma: TenantTimezoneReader,
  tenantId: string,
  startDate?: string,
  endDate?: string,
): Promise<{ gte?: Date; lt?: Date }> {
  if (!startDate && !endDate) return {};
  if (startDate) parseCalendarDay(startDate, 'start_date');
  if (endDate) parseCalendarDay(endDate, 'end_date');

  const timezone = await resolveTenantTimezone(prisma, tenantId);
  const gte = startDate
    ? tenantWallClockToUtc(timezone, `${startDate}T00:00:00`)
    : undefined;
  const lt = endDate
    ? tenantWallClockToUtc(timezone, `${nextCalendarDay(endDate)}T00:00:00`)
    : undefined;
  if (gte && lt && gte >= lt) {
    throw new RangeError('start_date must be on or before end_date');
  }
  return { ...(gte ? { gte } : {}), ...(lt ? { lt } : {}) };
}

/**
 * Prisma-aware wrapper: resolve the tenant zone, then interpret `value` in it.
 * Use this for every client-supplied datetime that lands in a `@db.Timestamptz`
 * column (INV-TIME-001).
 */
export async function resolveTenantInstant(
  prisma: PrismaService,
  tenantId: string,
  value: string,
): Promise<Date> {
  return tenantWallClockToUtc(
    await resolveTenantTimezone(prisma, tenantId),
    value,
  );
}

/**
 * Resolve the tenant's LOCAL calendar date as a `YYYY-MM-DD` string for the
 * given instant (default: now). Use this for any `@db.Date` (date-only) column.
 *
 * Writing `new Date()` (a full UTC timestamp) into a `@db.Date` column makes
 * Postgres truncate to the UTC calendar date — so an early-morning create in a
 * UTC+ tenant (when UTC is still the previous day) stores the date one day
 * early. That is especially damaging when the column is part of a `@@unique`
 * key. The correct stored value is the tenant-local calendar date.
 *
 * `en-CA` formats as `YYYY-MM-DD`. Prisma accepts a date-only string for a
 * `@db.Date` field (the generated create-input type is `Date | string`), and a
 * plain string avoids the UTC-midnight reconstruction ambiguity of `new Date()`.
 */
export async function resolveTenantLocalDate(
  prisma: TenantTimezoneReader,
  tenantId: string,
  at: Date = new Date(),
): Promise<string> {
  const tz = await resolveTenantTimezone(prisma, tenantId);
  return tenantCalendarDate(tz, at);
}

/**
 * The calendar date (`YYYY-MM-DD`) that `at` falls on in an already-resolved
 * IANA zone. Sync, so a caller that holds the school's zone needs no database
 * read. The one place the school-calendar day is derived from an instant;
 * callers pass the school's zone, never the server's (BP-GLOBAL-AC-006).
 * `en-CA` formats as `YYYY-MM-DD`.
 */
export function tenantCalendarDate(tz: string, at: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: tz }).format(at);
}

const DATE_ONLY_INPUT = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Resolve a client-supplied calendar-day value for an `@db.Date` column.
 *
 * A bare YYYY-MM-DD already names a calendar day and must survive unchanged.
 * A date-time names either an instant (when it has an offset) or a tenant wall
 * clock (when it has none); convert that value to the calendar day observed in
 * the tenant's configured IANA timezone before constructing UTC midnight for
 * Prisma. This prevents `2026-08-23T00:00:00+03:00` becoming August 22 when
 * PostgreSQL truncates its UTC representation to DATE.
 */
export async function resolveTenantCalendarDateInput(
  prisma: PrismaService,
  tenantId: string,
  value: string,
): Promise<Date> {
  const input = value.trim();
  if (DATE_ONLY_INPUT.test(input)) {
    parseCalendarDay(input, 'calendar date');
    return new Date(`${input}T00:00:00.000Z`);
  }
  const timezone = await resolveTenantTimezone(prisma, tenantId);
  const instant = tenantWallClockToUtc(timezone, input);
  const localDate = new Intl.DateTimeFormat('en-CA', {
    timeZone: timezone,
  }).format(instant);
  return new Date(`${localDate}T00:00:00.000Z`);
}

/**
 * Start-of-today as a date-only boundary (the tenant-local calendar day at UTC
 * midnight), for filtering `@db.Date` columns.
 *
 * A `@db.Date` column is a calendar date stored at UTC midnight; comparing it to
 * `new Date()` (the current INSTANT) is an off-by-one for the current day: an
 * "overdue" `{ lt: new Date() }` flags a row due TODAY as overdue, and an
 * "upcoming"/"active" `{ gte: new Date() }` EXCLUDES a row dated today — both
 * worse for UTC+ (African) tenants whose local day is still current. Use this
 * boundary instead: `{ lt: startOfTenantLocalDay }` excludes today and
 * `{ gte: startOfTenantLocalDay }` includes today, matching the tenant-local
 * calendar-date semantics the fine/return engines already use.
 */
export async function startOfTenantLocalDay(
  prisma: TenantTimezoneReader,
  tenantId: string,
  at: Date = new Date(),
): Promise<Date> {
  return new Date(await resolveTenantLocalDate(prisma, tenantId, at));
}

/**
 * R120-26 / R120-27 — INV-TIME-001. The tenant-local calendar MONTH, expressed
 * as `@db.Date`-compatible boundaries (UTC midnight on each calendar day).
 *
 * Both defects this replaces built the window from the SERVER instant:
 *   - `const start = new Date(); start.setDate(1)` keeps the current
 *     time-of-day, so `end_date >= start` dropped every event ending on the 1st
 *     (a `@db.Date` value is 00:00:00+00 and 00:00 < 09:15).
 *   - `new Date(now.getFullYear(), now.getMonth(), 1)` is UTC month-start on
 *     Vercel, which disagrees with `payment_date` — written as the TENANT-local
 *     calendar date — for the offset-sized window at each month boundary.
 *
 * `monthEnd` is `Date.UTC(y, m, 0)`: the last day of the tenant-local month at
 * UTC midnight, so it is inclusive on a `@db.Date` column without dragging in
 * the following day. `nextMonthStart` is the exclusive upper bound to use with
 * `lt` on a half-open window.
 */
export async function tenantLocalMonthBounds(
  prisma: PrismaService,
  tenantId: string,
  at: Date = new Date(),
): Promise<{
  monthStart: Date;
  monthEnd: Date;
  nextMonthStart: Date;
  prevMonthStart: Date;
}> {
  const localToday = await resolveTenantLocalDate(prisma, tenantId, at);
  const [y, m] = localToday.split('-').map(Number);
  return {
    monthStart: new Date(utcMillis(y, m - 1, 1)),
    monthEnd: new Date(utcMillis(y, m, 0)),
    nextMonthStart: new Date(utcMillis(y, m, 1)),
    prevMonthStart: new Date(utcMillis(y, m - 2, 1)),
  };
}

/**
 * Tenant-local calendar month as true UTC instants for Timestamptz columns.
 * `periodEnd` is the exclusive next-month boundary; subtracting a storage
 * precision guesses creates a gap for higher-precision database instants.
 */
export async function tenantLocalMonthInstantBounds(
  prisma: TenantTimezoneReader,
  tenantId: string,
  at: Date = new Date(),
): Promise<{ periodStart: Date; periodEnd: Date; nextPeriodStart: Date }> {
  const timezone = await resolveTenantTimezone(prisma, tenantId);
  const localToday = await resolveTenantLocalDate(prisma, tenantId, at);
  const [year, month] = localToday.split('-').map(Number);
  const nextYear = month === 12 ? year + 1 : year;
  const nextMonth = month === 12 ? 1 : month + 1;
  const wall = (y: number, m: number) =>
    `${y}-${String(m).padStart(2, '0')}-01T00:00:00`;
  const periodStart = tenantWallClockToUtc(timezone, wall(year, month));
  const nextPeriodStart = tenantWallClockToUtc(
    timezone,
    wall(nextYear, nextMonth),
  );
  return {
    periodStart,
    periodEnd: nextPeriodStart,
    nextPeriodStart,
  };
}
