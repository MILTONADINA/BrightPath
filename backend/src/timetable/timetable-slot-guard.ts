import { BadRequestException } from '@nestjs/common';
import { Prisma } from '@prisma/client';

/**
 * Shared create+update slot invariant for timetable_entries: a period must be a
 * forward time range (start before end) and have a positive period number.
 *
 * Extracted into its own file so both createEntry() and updateEntry() call the
 * SAME guard — the update path previously skipped it and admitted start_time >=
 * end_time. Also keeps TimetableEntriesService under the backend service line
 * limit.
 */
export function assertValidSlot(
  data: Prisma.timetable_entriesUncheckedCreateInput,
) {
  const toMin = (t: unknown): number | null => {
    if (typeof t !== 'string') return null;
    const [h, m] = t.split(':').map(Number);
    return Number.isFinite(h) && Number.isFinite(m) ? h * 60 + m : null;
  };
  const s = toMin(data.start_time);
  const e = toMin(data.end_time);
  if (s != null && e != null && s >= e)
    throw new BadRequestException('start_time must be before end_time');
  if (data.period_number != null && Number(data.period_number) < 1)
    throw new BadRequestException('period_number must be >= 1');
}

/** Format a stored @db.Time DateTime back to "HH:MM" for slot re-validation. */
function timeToHHMM(value: unknown): string | undefined {
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    const h = String(value.getUTCHours()).padStart(2, '0');
    const m = String(value.getUTCMinutes()).padStart(2, '0');
    return `${h}:${m}`;
  }
  return undefined;
}

/**
 * Re-run the create-path slot invariant for an UPDATE: merge the (optional)
 * patch times/period over the existing row (whose times are stored as @db.Time
 * DateTime → coerced back to "HH:MM" for the string comparator), then validate.
 */
export function assertValidSlotForUpdate(
  existing: { start_time: unknown; end_time: unknown; period_number: unknown },
  data: Prisma.timetable_entriesUncheckedUpdateInput,
) {
  assertValidSlot({
    start_time:
      typeof data.start_time === 'string'
        ? data.start_time
        : timeToHHMM(existing.start_time),
    end_time:
      typeof data.end_time === 'string'
        ? data.end_time
        : timeToHHMM(existing.end_time),
    period_number:
      data.period_number === undefined
        ? (existing.period_number as number)
        : (data.period_number as number),
  } as Prisma.timetable_entriesUncheckedCreateInput);
}
