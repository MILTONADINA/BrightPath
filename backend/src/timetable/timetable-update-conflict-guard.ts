import { ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { timetableTimeToDate } from './timetable-time-coerce';

/**
 * UPDATE-path double-booking guard for PATCH /timetable/entries/:id.
 *
 * createEntry and bulkCreateEntries both run assertNoTimetableConflicts
 * (timetable-conflict-guard), but the update path never did — a PATCH could
 * re-point an entry onto a slot that double-books a teacher, class section or
 * room. That guard's committed-row query cannot exclude the entry's OWN row
 * (its `excludeId` parameter is unused), so a merged-row re-check through it
 * would 409 every no-op save. This guard mirrors its `overlapWhere` semantics
 * EXACTLY — same timetable + day, overlapping half-open [start,end) time OR
 * same period_number, same section OR teacher OR (non-blank) room — with
 * `id: { not: excludeId }` added so the row never conflicts with itself.
 * Keep the two files in lock-step if the conflict semantics ever change.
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
  prisma: PrismaService,
  tenantId: string,
  existing: CommittedEntry,
  data: Prisma.timetable_entriesUncheckedUpdateInput,
  excludeId: string,
): Promise<void> {
  const merged = {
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
  // Same resource predicate as the create-path guard: section always, teacher
  // when assigned, room only when genuinely specified (blank rooms must not
  // collide with every other blank room).
  const resource: Prisma.timetable_entriesWhereInput[] = [
    { class_section_id: merged.class_section_id },
  ];
  if (merged.teacher_id) resource.push({ teacher_id: merged.teacher_id });
  const room = typeof merged.room === 'string' ? merged.room.trim() : '';
  if (room.length > 0) resource.push({ room });
  const count = await prisma.timetable_entries.count({
    where: {
      tenant_id: tenantId,
      id: { not: excludeId },
      timetable_id: merged.timetable_id,
      day_of_week: merged.day_of_week,
      OR: [
        {
          // Half-open [start,end): back-to-back slots do NOT conflict.
          start_time: { lt: merged.end_time },
          end_time: { gt: merged.start_time },
        },
        { period_number: merged.period_number },
      ],
      AND: [{ OR: resource }],
    },
  });
  if (count > 0) {
    throw new ConflictException(
      'Timetable slot conflicts with an existing entry (teacher, class or room double-booked)',
    );
  }
}
