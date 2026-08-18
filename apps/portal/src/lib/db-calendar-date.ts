import { format } from "date-fns";

/**
 * Display formatting for Prisma `@db.Date` columns.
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
 * are genuine instants and keep normal local-timezone formatting. The one
 * ambiguous input is a timestamptz landing on exactly 00:00:00.000Z, which is
 * rendered as its UTC day; that trade is deliberate — mis-rendering every
 * calendar date is the far commoner failure.
 */

/** `YYYY-MM-DD`, optionally with the UTC-midnight suffix Prisma emits for `@db.Date`. */
const CALENDAR_DAY = /^(\d{4})-(\d{2})-(\d{2})(?:T00:00:00(?:\.0+)?Z)?$/;

export const NO_DATE = "—";

/**
 * Format a `@db.Date` wire value for display.
 *
 * @param value   bare `YYYY-MM-DD`, Prisma's UTC-midnight ISO string, a real
 *                instant, or null/undefined/unparseable.
 * @param pattern date-fns pattern, e.g. `"MMM d, yyyy"`.
 * @param fallback rendered when there is no usable date (an em-dash by default,
 *                so a missing date reads as missing rather than "Invalid Date").
 */
export function formatDbDate(
  value: string | Date | null | undefined,
  pattern: string,
  fallback: string = NO_DATE,
): string {
  if (value === null || value === undefined || value === "") return fallback;

  if (typeof value === "string") {
    const day = CALENDAR_DAY.exec(value);
    if (day) {
      // Local midnight of that exact calendar day — no UTC conversion happens.
      const local = new Date(Number(day[1]), Number(day[2]) - 1, Number(day[3]));
      return format(local, pattern);
    }
  }

  const instant = value instanceof Date ? value : new Date(value);
  return Number.isNaN(instant.getTime()) ? fallback : format(instant, pattern);
}
