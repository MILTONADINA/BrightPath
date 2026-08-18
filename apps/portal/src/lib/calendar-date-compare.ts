import { differenceInCalendarDays } from "date-fns";

/**
 * Comparison counterpart to `format-calendar-date.ts` (which renders `@db.Date`
 * values). Same premise: a `@db.Date` column — library_borrowings.due_date,
 * student_enrollments.enrollment_date — is a CALENDAR DATE, and Prisma
 * serialises it as UTC midnight ("2099-04-30T00:00:00.000Z"). Comparing that
 * instant against `new Date()` makes a loan look overdue from the evening
 * BEFORE its due date west of UTC, and elapsed-millisecond division
 * over-counts the days-overdue figure by one for the same reason.
 *
 * These helpers anchor the value at LOCAL midnight and count whole calendar
 * days, matching the backend's rule that a book due TODAY is not yet overdue
 * (`due_date: { lt: startOfToday }` — library-borrowings.service.ts,
 * library-books.service.ts).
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
    const local = new Date(year, month - 1, day);
    // Reject impossible calendar dates ("2026-02-31" rolls over into March).
    const roundTrips =
      local.getFullYear() === year &&
      local.getMonth() === month - 1 &&
      local.getDate() === day;
    return roundTrips ? local : null;
  }

  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

/** Whole calendar days the given date is in the past; 0 on the date itself. */
export function calendarDaysPast(value?: string | null): number {
  const date = parseCalendarDate(value);
  return date ? differenceInCalendarDays(new Date(), date) : 0;
}

/** True only once the calendar day AFTER `value` has started. */
export function isCalendarDatePast(value?: string | null): boolean {
  return calendarDaysPast(value) > 0;
}
