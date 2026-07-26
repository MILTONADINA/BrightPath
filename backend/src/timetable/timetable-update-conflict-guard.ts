import { Prisma } from '@prisma/client';
import { timetableTimeToDate } from './timetable-time-coerce';
import {
  assertNoTimetableConflicts,
  EntryLike,
} from './timetable-conflict-guard';

/**
 * UPDATE-path double-booking guard for PATCH /timetable/entries/:id.
 *
 * createEntry and bulkCreateEntries both run assertNoTimetableConflicts. Build
 * the UPDATE path's merged row here, then delegate to that same set-based guard
 * with `excludeId` so a no-op save does not conflict with its own committed row.
 * Sharing the query and comparator prevents create/update overlap semantics
 * from drifting apart again.
 *
 * The MERGED row (patch value when present, else the committed value) is what
 * gets validated: patch times arrive as validated "HH:MM" strings (this runs
 * BEFORE coerceSlotTimes), committed @db.Time(6) values arrive as epoch-day
 * Dates — both coerce to comparable @db.Time Dates here.
 */

type CommittedEntry = {
  timetable_id: string;
  class_section_id: string;
  teacher_id: string | null;
  day_of_week: string;
  period_number: number;
  start_time: Date;
  end_time: Date;
  room: string | null;
};

function mergedTime(patch: unknown, committed: Date): Date {
  return typeof patch === 'string' ? timetableTimeToDate(patch) : committed;
}

/** Nullable FK/text merge: an explicit null in the patch clears the field. */
function mergedNullable(
  patch: unknown,
  committed: string | null,
): string | null {
  if (patch === null) return null;
  return typeof patch === 'string' ? patch : committed;
}

export async function assertNoConflictsForUpdate(
  prisma: Prisma.TransactionClient,
  tenantId: string,
  existing: CommittedEntry,
  data: Prisma.timetable_entriesUncheckedUpdateInput,
  excludeId: string,
): Promise<void> {
  const merged: EntryLike = {
    timetable_id:
      typeof data.timetable_id === 'string'
        ? data.timetable_id
        : existing.timetable_id,
    class_section_id:
      typeof data.class_section_id === 'string'
        ? data.class_section_id
        : existing.class_section_id,
    teacher_id: mergedNullable(data.teacher_id, existing.teacher_id),
    day_of_week:
      typeof data.day_of_week === 'string'
        ? data.day_of_week
        : existing.day_of_week,
    period_number:
      typeof data.period_number === 'number'
        ? data.period_number
        : existing.period_number,
    start_time: mergedTime(data.start_time, existing.start_time),
    end_time: mergedTime(data.end_time, existing.end_time),
    room: mergedNullable(data.room, existing.room),
  };
  await assertNoTimetableConflicts(prisma, tenantId, [merged], excludeId);
}
