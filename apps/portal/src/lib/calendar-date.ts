import { format } from "date-fns";

/**
 * Rendering helpers for CALENDAR-DATE API values (Postgres `date` columns,
 * `@db.Date` in backend/prisma/schema.prisma — e.g.
 * `subscription_invoices.due_date`, `payment_installments.due_date/paid_date`,
 * `payment_plans.start_date`).
 *
 * Prisma serialises a `@db.Date` column as UTC midnight
 * ("2026-08-15T00:00:00.000Z"), and some endpoints emit the bare
 * "2026-08-15". Both are calendar days, NOT instants: feeding either to
 * `new Date(value)` produces a UTC instant that renders as the PREVIOUS day for
 * every viewer west of UTC (an invoice due 15 Aug shows "Aug 14" in Chicago).
 * Parse the calendar parts instead so the day never moves.
 *
 * Real timestamps (`@db.Timestamptz` — created_at, processed_at, paid_at) are
 * instants and must keep using `new Date(value)` + local formatting.
 */

const CALENDAR_PARTS = /^(\d{4})-(\d{2})-(\d{2})/;

export type CalendarDateInput = string | Date | null | undefined;

/** Parse a date-only API value into a local Date at midnight. */
export function parseCalendarDate(value: CalendarDateInput): Date | null {
  if (!value) return null;
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value;
  }
  const parts = CALENDAR_PARTS.exec(value);
  if (parts) {
    const parsed = new Date(
      Number(parts[1]),
      Number(parts[2]) - 1,
      Number(parts[3]),
    );
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  }
  const fallback = new Date(value);
  return Number.isNaN(fallback.getTime()) ? null : fallback;
}

/**
 * Format a date-only API value. Returns null for missing/unparseable input so
 * callers can render their own placeholder instead of "Invalid Date".
 */
export function formatCalendarDate(
  value: CalendarDateInput,
  pattern = "MMM d, yyyy",
): string | null {
  const parsed = parseCalendarDate(value);
  return parsed ? format(parsed, pattern) : null;
}
