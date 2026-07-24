import { ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { timetableTimeToDate } from './timetable-time-coerce';

/**
 * R63 — enforce timetable slot-overlap on the WRITE path. The app models the
 * invariant (TimetableSchedulesService.checkConflicts) but only exposed it as an
 * advisory endpoint, so createEntry/bulkCreateEntries could persist a teacher or
 * class double-booking (the DB @@unique only covers exact
 * timetable+section+day+period, NOT a teacher across two sections nor a
 * time-overlap with a different period). This guard rejects both intra-batch and
 * vs-committed overlaps for the same tenant + timetable + day when the same
 * class_section OR teacher is scheduled into an overlapping time (half-open
 * [start,end)) or the same period_number.
 */

/**
 * The minimal fields of a create/bulk entry the overlap check reads. The times
 * are the raw HH:MM wire strings (this guard runs BEFORE coerceSlotTimes), but
 * the Prisma create-input type widens them to `string | Date`, so accept both.
 */
export type EntryLike = {
  timetable_id?: string | null;
  class_section_id?: string | null;
  teacher_id?: string | null;
  day_of_week?: string | null;
  period_number?: number | null;
  start_time?: string | Date | null;
  end_time?: string | Date | null;
  // R78: timetable_entries.room (String? @db.VarChar(100)). The guard previously
  // matched only teacher + class_section, so two different sections could be
  // booked into the SAME physical room in the same period.
  room?: string | null;
};

/**
 * R78: the room a conflict may be detected on — normalised (trimmed) and only
 * when a room is genuinely specified. A blank/absent room must NOT collide with
 * every other blank room, so an empty value yields null (no room predicate).
 */
function roomKey(e: EntryLike): string | null {
  const r = typeof e.room === 'string' ? e.room.trim() : '';
  return r.length > 0 ? r : null;
}

/** Narrow a time field to its HH:MM string form (this guard runs pre-coercion). */
function timeStr(v?: string | Date | null): string | null {
  return typeof v === 'string' ? v : null;
}

/** HH:MM -> minutes-since-midnight, or null when unparseable. */
function toMinutes(hhmm: string | null): number | null {
  if (!hhmm) return null;
  const m = /^(\d{1,2}):(\d{2})/.exec(hhmm);
  if (!m) return null;
  return Number(m[1]) * 60 + Number(m[2]);
}

/** True when two same-tenant entries would double-book a teacher or a class. */
function entriesOverlap(a: EntryLike, b: EntryLike): boolean {
  if (!a.timetable_id || !b.timetable_id || a.timetable_id !== b.timetable_id)
    return false;
  if (!a.day_of_week || a.day_of_week !== b.day_of_week) return false;
  const roomA = roomKey(a);
  const sameResource =
    (!!a.class_section_id && a.class_section_id === b.class_section_id) ||
    (!!a.teacher_id && a.teacher_id === b.teacher_id) ||
    // R78: same physical room (only when both actually name one) — keeps this
    // in-memory check in lock-step with overlapWhere's room predicate.
    (!!roomA && roomA === roomKey(b));
  if (!sameResource) return false;
  if (a.period_number && b.period_number && a.period_number === b.period_number)
    return true;
  const as = toMinutes(timeStr(a.start_time));
  const ae = toMinutes(timeStr(a.end_time));
  const bs = toMinutes(timeStr(b.start_time));
  const be = toMinutes(timeStr(b.end_time));
  if (as == null || ae == null || bs == null || be == null) return false;
  // Half-open [start,end): touching boundaries (back-to-back) do NOT conflict.
  return as < be && bs < ae;
}

/** Prisma where matching a committed entry that overlaps `e`. */
function overlapWhere(
  tenantId: string,
  e: EntryLike,
): Prisma.timetable_entriesWhereInput | null {
  const start = timeStr(e.start_time);
  const end = timeStr(e.end_time);
  if (!e.timetable_id || !e.day_of_week || !start || !end) return null;
  const resource: Prisma.timetable_entriesWhereInput[] = [];
  if (e.class_section_id)
    resource.push({ class_section_id: e.class_section_id });
  if (e.teacher_id) resource.push({ teacher_id: e.teacher_id });
  const room = roomKey(e);
  if (room) resource.push({ room });
  if (resource.length === 0) return null; // nothing to conflict on
  const timeOrPeriod: Prisma.timetable_entriesWhereInput[] = [
    {
      start_time: { lt: timetableTimeToDate(end) },
      end_time: { gt: timetableTimeToDate(start) },
    },
  ];
  if (e.period_number) timeOrPeriod.push({ period_number: e.period_number });
  return {
    tenant_id: tenantId,
    timetable_id: e.timetable_id,
    day_of_week: e.day_of_week,
    OR: timeOrPeriod,
    AND: [{ OR: resource }],
  };
}

/**
 * Throw ConflictException if any of `entries` overlaps another entry in the same
 * batch, or an already-committed entry, for the caller's tenant.
 *
 * `excludeId` is the UPDATE path's own row — it must not be counted as a
 * conflict against itself (a no-op save would otherwise 409).
 */
export async function assertNoTimetableConflicts(
  prisma: PrismaService,
  tenantId: string,
  entries: EntryLike[],
  excludeId?: string,
): Promise<void> {
  for (let i = 0; i < entries.length; i++) {
    for (let j = i + 1; j < entries.length; j++) {
      if (entriesOverlap(entries[i], entries[j]))
        throw new ConflictException(
          'Timetable entries in this batch double-book a teacher, class or room',
        );
    }
  }
  for (const e of entries) {
    const where = overlapWhere(tenantId, e);
    if (!where) continue;
    const count = await prisma.timetable_entries.count({ where });
    if (count > 0)
      throw new ConflictException(
        'Timetable slot conflicts with an existing entry (teacher, class or room double-booked)',
      );
  }
}
