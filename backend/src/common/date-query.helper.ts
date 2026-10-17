import { BadRequestException } from '@nestjs/common';

/**
 * Parse an optional caller-supplied date-query param into a Date, rejecting a
 * malformed value with a clean 400 instead of letting `new Date('garbage')`
 * (Invalid Date) flow into a Prisma date filter and surface as an opaque 500.
 * Returns undefined for an absent/empty value (filter simply not applied).
 */
export function toValidDate(
  value: string | undefined,
  label = 'date',
): Date | undefined {
  if (value === undefined || value === '') return undefined;
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    throw new BadRequestException(`Invalid ${label}`);
  }
  return parsed;
}

/**
 * The exclusive upper bound for a date-only `end` param applied to an INSTANT
 * column (`@db.Timestamptz`).
 *
 * `new Date('2026-08-21')` is 2026-08-21T00:00:00Z, so
 * `created_at: { lte: endDate }` excluded everything recorded DURING the end
 * date — a report for start=end=today returned zero however much was invoiced,
 * and every range was one day shorter than the caller asked for.
 *
 * `lt` an exclusive next-midnight is the correct shape. A full datetime `end`
 * is honoured as given: only a bare date is extended.
 */
export function endOfDayExclusive(value: string): Date {
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    throw new BadRequestException('Invalid end date');
  }
  // A bare `YYYY-MM-DD` parses to UTC midnight; anything with a time component
  // is already an instant the caller chose deliberately.
  const isDateOnly = /^\d{4}-\d{2}-\d{2}$/.test(value.trim());
  return isDateOnly ? new Date(parsed.getTime() + 24 * 60 * 60 * 1000) : parsed;
}
