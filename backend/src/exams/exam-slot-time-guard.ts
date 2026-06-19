import { BadRequestException } from '@nestjs/common';

/**
 * Shared create+update slot invariant for exam_timetable_slots: end_time must
 * be strictly after start_time (mirrors exams-create.helper:78-80).
 *
 * Lives in its own file so both create() and update() call the SAME guard and
 * the service stays under the backend service line limit. Both paths previously
 * skipped this — create accepted any pair; update merged the patch without a
 * guard, so a PATCH could flip end_time at/before start_time. No-op when either
 * coerced @db.Time value is absent (partial update touching neither time).
 */
export function assertSlotTimes(start?: Date | null, end?: Date | null) {
  if (start && end && end.getTime() <= start.getTime()) {
    throw new BadRequestException('end_time must be after start_time');
  }
}

/**
 * Update variant: merge the (optional) patch times over the existing row's
 * stored times, coercing the HH:mm[:ss] wire value via `toTime`, then run the
 * shared invariant. A PATCH touching only one time must still respect the other.
 */
export function assertSlotTimesForUpdate(
  existing: { start_time: Date | null; end_time: Date | null },
  patch: { start_time?: string; end_time?: string },
  toTime: (value: string) => Date,
) {
  const start =
    patch.start_time !== undefined
      ? toTime(patch.start_time)
      : existing.start_time;
  const end =
    patch.end_time !== undefined ? toTime(patch.end_time) : existing.end_time;
  assertSlotTimes(start, end);
}
