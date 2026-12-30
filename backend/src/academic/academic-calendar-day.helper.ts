import { BadRequestException } from '@nestjs/common';
import { utcCalendarDate } from '../common/utc-calendar-day';

/**
 * INV-TIME-008: a `@db.Date` column stores the calendar day the client wrote.
 * An offset datetime such as `2026-03-01T00:30:00+02:00` is 2026-02-28T22:30Z,
 * so converting it to a Date before storage would shift the day to the
 * previous one. The written day is the authority; the offset is discarded.
 */
export function academicCalendarDay(
  value: Date | string,
  label: string,
): string {
  if (value instanceof Date) {
    if (Number.isNaN(value.getTime())) {
      throw new BadRequestException(`${label} must be a valid date`);
    }
    // A Date bound to a @db.Date column is UTC midnight by Prisma convention.
    return value.toISOString().slice(0, 10);
  }
  // Extended (2026-03-01) and basic (20260301) ISO dates, as IsDateString admits.
  const match = /^(\d{4})-?(\d{2})-?(\d{2})(?:$|[T ])/.exec(value);
  if (!match) {
    throw new BadRequestException(`${label} must be a valid date`);
  }
  const day = `${match[1]}-${match[2]}-${match[3]}`;
  try {
    utcCalendarDate(day, label);
  } catch {
    throw new BadRequestException(`${label} must be a valid date`);
  }
  return day;
}

/** Absent bounds stay absent: the write and ordering checks own that case. */
export function optionalAcademicCalendarDay<
  T extends Date | string | null | undefined,
>(value: T, label: string): T | string {
  return value == null ? value : academicCalendarDay(value, label);
}

/**
 * Optional bound as a UTC-midnight Date, for Prisma `@db.Date` writes. Prisma
 * rejects a date-only string for a DateTime field (PrismaClientValidationError,
 * "Expected ISO-8601 DateTime"), so the day string is never the write value.
 */
export function optionalAcademicCalendarDate<
  T extends Date | string | null | undefined,
>(value: T, label: string): Exclude<T, string> | Date {
  return value == null
    ? (value as Exclude<T, string>)
    : academicCalendarDate(value, label);
}

/** The calendar day as a UTC-midnight Date, for Prisma `@db.Date` writes. */
export function academicCalendarDate(
  value: Date | string,
  label: string,
): Date {
  return utcCalendarDate(academicCalendarDay(value, label), label);
}
