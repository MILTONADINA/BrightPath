import { calendarDayDistance, isPastDueDay } from "@/lib/date/tenant-day";

/**
 * Comparison counterpart to `format-calendar-date.ts` (which renders `@db.Date`
 * values). Same premise: a `@db.Date` column — library_borrowings.due_date,
 * student_enrollments.enrollment_date — is a CALENDAR DATE, and Prisma
 * serialises it as UTC midnight ("2099-04-30T00:00:00.000Z"). Comparing that
 * instant against `new Date()` makes a loan look overdue from the evening
 * BEFORE its due date west of UTC, and elapsed-millisecond division
 * over-counts the days-overdue figure by one for the same reason.
 *
 * INV-TIME-001: comparisons require a caller-supplied tenant day. Anchoring at
 * browser-local midnight still disagrees with the backend for remote viewers.
 */

const CALENDAR_DATE = /^(\d{4})-(\d{2})-(\d{2})/;

/** Parses a calendar-date value to LOCAL midnight of that date. */
export function parseCalendarDate(value?: string | null): Date | null {
  if (!value) return null;

  const parts = CALENDAR_DATE.exec(value);
  if (parts) {
    const year = Number(parts[1]);
    const month = Number(parts[2]);
    const day = Number(parts[3]);
    // setFullYear, not the Date(y, m, d) constructor: that maps years 0-99 to 1900-1999.
    const local = new Date(2000, 0, 1);
    local.setFullYear(year, month - 1, day);
    // Reject impossible calendar dates ("2026-02-31" rolls over into March).
    const roundTrips =
      year >= 1 &&
      local.getFullYear() === year &&
      local.getMonth() === month - 1 &&
      local.getDate() === day;
    return roundTrips ? local : null;
  }

  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

/** Whole tenant calendar days the given date is in the past. */
export function calendarDaysPast(value: string | null | undefined, today: string): number {
  return Math.max(0, calendarDayDistance(value, today));
}

/** True only once the calendar day AFTER `value` has started. */
export function isCalendarDatePast(value: string | null | undefined, today: string): boolean {
  return isPastDueDay(value, today);
}
