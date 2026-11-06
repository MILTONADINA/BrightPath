import { format } from "date-fns";

/**
 * Display formatting for Prisma `@db.Date` columns.
 *
 * R121-35 — INV-TIME-001: tenant calendar days MUST remain calendar days;
 * viewer offset, UTC conversion, and device timezone cannot change their label.
 *
 * WHY: a `@db.Date` column is a CALENDAR DAY, not an instant.
 * `payments.payment_date` and `exam_timetable_entries.exam_date` are both
 * `DateTime @db.Date` in backend/prisma/schema.prisma, and Prisma serialises
 * them to JSON as UTC midnight — `"2025-03-10T00:00:00.000Z"` — while some
 * callers pass the bare `"2025-03-10"`. `new Date(...)` turns BOTH into an
 * instant, so `format()` in any timezone west of UTC (Cape Verde UTC−1, and any
 * travelling/diaspora user) rendered the PREVIOUS day: an exam sat on Mar 10
 * displayed as "Mar 09", a payment made Jul 1 displayed as "Jun 30".
 *
 * So: read the calendar parts straight off the string and rebuild a LOCAL date.
 * The day can then never move, in any timezone. This is the date twin of
 * `formatWallClockTime` for `@db.Time`.
 *
 * Values that carry a real time-of-day (`created_at`, any `@db.Timestamptz`)
 * are genuine instants and are OUTSIDE this helper's contract; callers must use
 * their normal instant formatter. A non-midnight ISO/Date is rejected rather
 * than silently stripping its time-of-day.
 */

/** `YYYY-MM-DD`, optionally with the UTC-midnight suffix Prisma emits for `@db.Date`. */
const CALENDAR_DAY = /^(\d{4})-(\d{2})-(\d{2})(?:T00:00:00(?:\.0+)?Z)?$/;

export const NO_DATE = "—";

type CalendarParts = readonly [year: number, month: number, day: number];

function dbDateParts(value: string | Date | null | undefined): CalendarParts | null {
  if (value === null || value === undefined || value === "") return null;

  if (value instanceof Date) {
    if (Number.isNaN(value.getTime())) return null;
    if (
      value.getUTCHours() !== 0 ||
      value.getUTCMinutes() !== 0 ||
      value.getUTCSeconds() !== 0 ||
      value.getUTCMilliseconds() !== 0
    ) return null;
    // Prisma represents @db.Date as UTC midnight when a Date reaches this
    // boundary. Read its UTC calendar components; reading local components is
    // the exact viewer-offset bug R121-35 / INV-TIME-001 forbids.
    return [value.getUTCFullYear(), value.getUTCMonth() + 1, value.getUTCDate()];
  }

  const match = CALENDAR_DAY.exec(value);
  if (!match) return null;
  const parts = [Number(match[1]), Number(match[2]), Number(match[3])] as const;
  // Year 0000 is not a Postgres date (matches backend IsCalendarDate: first year is 0001).
  if (parts[0] < 1) return null;
  // setUTCFullYear, not Date.UTC: Date.UTC maps years 0-99 to 1900-1999.
  const probe = new Date(0);
  probe.setUTCFullYear(parts[0], parts[1] - 1, parts[2]);
  return probe.toISOString().slice(0, 10) === value.slice(0, 10) ? parts : null;
}

/** Preserve the exact `@db.Date` label when a transport needs `YYYY-MM-DD`. */
export function dbDateLabel(value: string | Date | null | undefined): string | null {
  const parts = dbDateParts(value);
  if (!parts) return null;
  const [year, month, day] = parts;
  return `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

/** Serialize a user-selected local calendar day without converting it to UTC. */
export function localDateLabel(value: Date | null | undefined): string | null {
  if (!value || Number.isNaN(value.getTime())) return null;
  return `${String(value.getFullYear()).padStart(4, "0")}-${String(value.getMonth() + 1).padStart(2, "0")}-${String(value.getDate()).padStart(2, "0")}`;
}

/** Rebuild a UI `Date` at local midnight without interpreting the day as UTC. */
export function dbDateToLocalDate(value: string | Date | null | undefined): Date | null {
  const parts = dbDateParts(value);
  if (!parts) return null;
  const [year, month, day] = parts;
  // setFullYear, not the Date(y, m, d) constructor: that also maps years 0-99 to 1900-1999.
  const local = new Date(2000, 0, 1);
  local.setFullYear(year, month - 1, day);
  return local;
}

/**
 * Format a `@db.Date` wire value for display.
 *
 * @param value   bare `YYYY-MM-DD`, Prisma's UTC-midnight wire value/Date, or
 *                null/undefined/unparseable. Real instants are rejected.
 * @param pattern date-fns pattern, e.g. `"MMM d, yyyy"`.
 * @param fallback rendered when there is no usable date (an em-dash by default,
 *                so a missing date reads as missing rather than "Invalid Date").
 */
export function formatDbDate(
  value: string | Date | null | undefined,
  pattern: string,
  fallback: string = NO_DATE,
): string {
  const local = dbDateToLocalDate(value);
  return local ? format(local, pattern) : fallback;
}
