import { PrismaService } from '../prisma/prisma.service';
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
  prisma: PrismaService,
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
    const parts = fmt.formatToParts(now);
    const get = (type: string) =>
      Number(parts.find((p) => p.type === type)?.value);
    const y = get('year');
    const mo = get('month');
    const d = get('day');
    let h = get('hour');
    if (h === 24) h = 0; // some engines emit '24' for midnight
    const mi = get('minute');
    const s = get('second');
    // The wall-clock the tenant sees, expressed as if it were UTC.
    const asUtc = Date.UTC(y, mo - 1, d, h, mi, s);
    // offsetMs = (tenant wall-clock - real UTC). For UTC+3 this is +3h.
    const offsetMs = asUtc - now.getTime();
    // Local midnight (same Y-M-D, 00:00:00) as a UTC instant, then shift back
    // by the offset to land on the true UTC moment of tenant-local midnight.
    const localMidnightAsUtc = Date.UTC(y, mo - 1, d, 0, 0, 0);
    return new Date(localMidnightAsUtc - offsetMs);
  } catch {
    const fallback = new Date(now);
    fallback.setUTCHours(0, 0, 0, 0);
    return fallback;
  }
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
  prisma: PrismaService,
  tenantId: string,
  at: Date = new Date(),
): Promise<string> {
  const tz = await resolveTenantTimezone(prisma, tenantId);
  return new Intl.DateTimeFormat('en-CA', { timeZone: tz }).format(at);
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
  prisma: PrismaService,
  tenantId: string,
  at: Date = new Date(),
): Promise<Date> {
  return new Date(await resolveTenantLocalDate(prisma, tenantId, at));
}
