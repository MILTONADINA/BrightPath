/**
 * INV-TIME-001 — a tenant-scoped BILLING MONTH, resolved in the tenant's own
 * IANA timezone.
 *
 * `_shared/tenant-calendar.ts` answers "which calendar DAY is it for this
 * tenant". Metering periods need the neighbouring question — "which UTC
 * instants bound this tenant's calendar MONTH" — because `usage_counters`
 * stores `period_start` / `period_end` as `timestamptz` and the
 * `increment_usage_counter` RPC arbitrates its ON CONFLICT on `period_start`
 * (applied-ddl.sql:14908-14975). Getting the instant wrong therefore does not
 * merely mislabel a row; it writes usage into the WRONG counter row.
 *
 * THE BUG THIS REPLACES: `new Date(now.getFullYear(), now.getMonth(), 1)` uses
 * the Deno edge runtime's zone (UTC). WhatsApp messages sent at 01:00 EAT on
 * 1 Sep for a Nairobi school were metered into the AUGUST counter — a school
 * that had exhausted its August quota stayed blocked for the first three hours
 * of September, and September was under-reported by the same volume.
 *
 * There is no defensible default zone here, so an unusable timezone raises
 * rather than falling back to UTC: metering into a knowingly wrong period is
 * worse than refusing to meter (the caller keeps the send in doubt and retries).
 */

interface TenantWallClock {
  year: number;
  month: number;
  /** (tenant wall clock − real UTC) in ms. For UTC+3 this is +3h. */
  offsetMs: number;
}

/**
 * The tenant's wall clock at `at`, plus the UTC offset in force there then.
 * Mirrors `backend/src/common/tenant-timezone.util.ts::tenantWallClock` so both
 * surfaces derive the offset the same way.
 */
function tenantWallClock(timeZone: string, at: Date): TenantWallClock {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(at);
  const get = (type: Intl.DateTimeFormatPartTypes): number =>
    Number(parts.find((part) => part.type === type)?.value);
  const year = get("year");
  const month = get("month");
  const day = get("day");
  let hour = get("hour");
  if (hour === 24) hour = 0; // some engines emit '24' for midnight
  const minute = get("minute");
  const second = get("second");
  if (
    !Number.isFinite(year) || !Number.isFinite(month) || !Number.isFinite(day)
  ) {
    throw new Error(`Unable to resolve wall clock for timezone ${timeZone}`);
  }
  const asUtc = Date.UTC(year, month - 1, day, hour, minute, second);
  return { year, month, offsetMs: asUtc - at.getTime() };
}

/**
 * Turn a tenant-local wall clock into the UTC instant it denotes.
 *
 * Two passes: the first resolves the offset in force at the approximate
 * instant, the second re-resolves it at that instant so a wall clock on the far
 * side of a DST transition lands on the correct offset.
 */
function wallClockToUtc(timeZone: string, asUtc: number): Date {
  const firstPass = asUtc - tenantWallClock(timeZone, new Date(asUtc)).offsetMs;
  return new Date(
    asUtc - tenantWallClock(timeZone, new Date(firstPass)).offsetMs,
  );
}

/**
 * The UTC instants bounding the calendar month that contains `now` IN
 * `timeZone`: `start` is local midnight on the 1st and `end` is the exclusive
 * local midnight starting the next month. The half-open interval has no
 * precision gap, including for TIMESTAMPTZ values with microseconds.
 *
 * Throws when `timeZone` is missing or not a usable IANA id — callers MUST fail
 * closed rather than meter into a guessed period.
 */
export function tenantMonthBoundsUtc(
  now: Date,
  timeZone: string,
): { start: Date; end: Date } {
  if (typeof timeZone !== "string" || timeZone.trim().length === 0) {
    throw new Error("A tenant IANA timezone is required to resolve a period");
  }
  if (!(now instanceof Date) || !Number.isFinite(now.getTime())) {
    throw new Error("A valid instant is required to resolve a period");
  }
  const zone = timeZone.trim();
  // `Intl.DateTimeFormat` raises RangeError on an unknown zone; let it out so
  // the caller cannot mistake a bad zone for a resolved period.
  const { year, month } = tenantWallClock(zone, now);
  return {
    start: wallClockToUtc(zone, Date.UTC(year, month - 1, 1, 0, 0, 0)),
    end: wallClockToUtc(zone, Date.UTC(year, month, 1, 0, 0, 0)),
  };
}
