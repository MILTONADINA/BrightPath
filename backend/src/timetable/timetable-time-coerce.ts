import { BadRequestException } from '@nestjs/common';

/**
 * timetable_entries.start_time / end_time are `DateTime @db.Time(6)` columns.
 * Prisma maps a Time column through a JS Date whose date part is ignored, so the
 * client expects a Date — NOT the validated bare "HH:MM" wire string the DTO
 * delivers. Passing the raw "HH:MM" string straight into create/createMany/update
 * throws PrismaClientValidationError ("input contains invalid characters") before
 * any DB round-trip, 500-ing every schedule write.
 *
 * Coerce the HH:MM value to a Date on a fixed epoch day (UTC), mirroring
 * exams-create.helper.timeToDate (and transport-routes / clinic-visits / …).
 */
export function timetableTimeToDate(value: string): Date {
  const full = /^\d{2}:\d{2}$/.test(value) ? `${value}:00` : value;
  const date = new Date(`1970-01-01T${full}Z`);
  // Defence in depth: an out-of-range HH:MM (e.g. '25:99') yields an Invalid
  // Date whose NaN getTime() would 500 at the @db.Time(6) column — reject cleanly.
  if (Number.isNaN(date.getTime())) {
    throw new BadRequestException('Invalid time value');
  }
  return date;
}

/**
 * Return a shallow copy of a create/update input with any string start_time /
 * end_time coerced to a @db.Time-compatible Date. Values that are absent or
 * already non-string (e.g. an update that omits the times) pass through
 * untouched. Must run AFTER assertValidSlot/assertValidSlotForUpdate so those
 * HH:MM string comparators still see the pre-coercion values.
 */
export function coerceSlotTimes<
  T extends { start_time?: unknown; end_time?: unknown },
>(data: T): T {
  const out = { ...data };
  if (typeof out.start_time === 'string') {
    out.start_time = timetableTimeToDate(out.start_time) as never;
  }
  if (typeof out.end_time === 'string') {
    out.end_time = timetableTimeToDate(out.end_time) as never;
  }
  return out;
}
