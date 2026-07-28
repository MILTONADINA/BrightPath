import { ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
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
 * are raw HH:MM wire strings on create and Prisma @db.Time Dates in committed
 * rows / the merged update path, so the comparator accepts both.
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

/** Time-of-day -> UTC milliseconds since midnight, or null when unparseable. */
function timeOfDay(value?: string | Date | null): number | null {
  if (value instanceof Date) {
    if (Number.isNaN(value.getTime())) return null;
    // Prisma returns @db.Time(6) as an epoch-day Date. Use UTC because create
    // coercion also fixes timetable times on 1970-01-01 UTC.
    return (
      value.getUTCHours() * 3_600_000 +
      value.getUTCMinutes() * 60_000 +
      value.getUTCSeconds() * 1_000 +
      value.getUTCMilliseconds()
    );
  }
  if (typeof value !== 'string') return null;
  const match = /^(\d{1,2}):(\d{2})/.exec(value);
  if (!match) return null;
  return Number(match[1]) * 3_600_000 + Number(match[2]) * 60_000;
}

/**
 * True when two same-tenant entries double-book a teacher, class, or room.
 *
 * Intra-batch rooms are both normalised because neither row is committed yet.
 * For a committed row, compare its raw room to the normalised incoming room,
 * exactly as the previous Prisma `{ room }` predicate did. Trimming a fetched
 * committed room could create a new false conflict when another batch resource
 * caused that row to be included in the shared candidate set.
 */
function entriesOverlap(
  a: EntryLike,
  b: EntryLike,
  bIsCommitted = false,
): boolean {
  if (!a.timetable_id || !b.timetable_id || a.timetable_id !== b.timetable_id)
    return false;
  if (!a.day_of_week || a.day_of_week !== b.day_of_week) return false;
  const roomA = roomKey(a);
  const roomB =
    bIsCommitted && typeof b.room === 'string' ? b.room : roomKey(b);
  const sameResource =
    (!!a.class_section_id && a.class_section_id === b.class_section_id) ||
    (!!a.teacher_id && a.teacher_id === b.teacher_id) ||
    // R78: same physical room (only when both actually name one) — keeps this
    // in-memory check in lock-step with the old Prisma room predicate.
    (!!roomA && roomA === roomB);
  if (!sameResource) return false;
  if (a.period_number && b.period_number && a.period_number === b.period_number)
    return true;
  const as = timeOfDay(a.start_time);
  const ae = timeOfDay(a.end_time);
  const bs = timeOfDay(b.start_time);
  const be = timeOfDay(b.end_time);
  if (as == null || ae == null || bs == null || be == null) return false;
  // Half-open [start,end): touching boundaries (back-to-back) do NOT conflict.
  return as < be && bs < ae;
}

type ConflictScope = {
  timetable_id: string;
  day_of_week: string;
};

function hasQueryTime(value?: string | Date | null): boolean {
  if (typeof value === 'string') {
    if (value.length === 0) return false;
    // Preserve overlapWhere's pre-query validation: DTO format alone admits
    // out-of-range values such as 25:00, which must 400 rather than reach SQL.
    timetableTimeToDate(value);
    return true;
  }
  return value instanceof Date && !Number.isNaN(value.getTime());
}

/**
 * The old per-entry overlapWhere skipped rows without a complete scope, time
 * range, or shared-resource predicate. Keep those eligibility rules while
 * building the set query.
 */
function conflictScope(e: EntryLike): ConflictScope | null {
  if (
    !e.timetable_id ||
    !e.day_of_week ||
    !hasQueryTime(e.start_time) ||
    !hasQueryTime(e.end_time)
  ) {
    return null;
  }
  if (!e.class_section_id && !e.teacher_id && !roomKey(e)) return null;
  return {
    timetable_id: e.timetable_id,
    day_of_week: e.day_of_week,
  };
}

function resourceWhere(
  entries: EntryLike[],
): Prisma.timetable_entriesWhereInput[] {
  const sections = new Set<string>();
  const teachers = new Set<string>();
  const rooms = new Set<string>();
  for (const entry of entries) {
    if (entry.class_section_id) sections.add(entry.class_section_id);
    if (entry.teacher_id) teachers.add(entry.teacher_id);
    const room = roomKey(entry);
    if (room) rooms.add(room);
  }
  return [
    ...[...sections].map((class_section_id) => ({ class_section_id })),
    ...[...teachers].map((teacher_id) => ({ teacher_id })),
    ...[...rooms].map((room) => ({ room })),
  ];
}

/**
 * Throw ConflictException if any of `entries` overlaps another entry in the same
 * batch, or an already-committed entry, for the caller's tenant.
 *
 * `excludeId` is the UPDATE path's own row — it must not be fetched as a
 * conflict candidate against itself (a no-op save would otherwise 409).
 */
export async function assertNoTimetableConflicts(
  prisma: Prisma.TransactionClient,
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

  const checkable = entries
    .map((entry) => ({ entry, scope: conflictScope(entry) }))
    .filter(
      (
        item,
      ): item is {
        entry: EntryLike;
        scope: ConflictScope;
      } => item.scope !== null,
    );
  if (checkable.length === 0) return;

  const scopes = [
    ...new Map(
      checkable.map(({ scope }) => [
        `${scope.timetable_id}\u0000${scope.day_of_week}`,
        scope,
      ]),
    ).values(),
  ];
  const resources = resourceWhere(checkable.map(({ entry }) => entry));
  const committed = await prisma.timetable_entries.findMany({
    where: {
      tenant_id: tenantId,
      ...(excludeId ? { id: { not: excludeId } } : {}),
      OR: scopes,
      AND: [{ OR: resources }],
    },
    select: {
      timetable_id: true,
      class_section_id: true,
      teacher_id: true,
      day_of_week: true,
      period_number: true,
      start_time: true,
      end_time: true,
      room: true,
    },
    // prisma-scan-allow-unbounded: the 1,000-row DTO cap bounds scopes/resources
    // and intra-batch work, but not previously committed rows. A `take` could
    // hide the one conflicting row and permit a real double-booking.
  });

  const committedByScope = new Map<string, EntryLike[]>();
  for (const row of committed) {
    const key = `${row.timetable_id}\u0000${row.day_of_week}`;
    const rows = committedByScope.get(key);
    if (rows) rows.push(row);
    else committedByScope.set(key, [row]);
  }
  for (const { entry, scope } of checkable) {
    const key = `${scope.timetable_id}\u0000${scope.day_of_week}`;
    if (
      committedByScope
        .get(key)
        ?.some((committedEntry) => entriesOverlap(entry, committedEntry, true))
    ) {
      throw new ConflictException(
        'Timetable slot conflicts with an existing entry (teacher, class or room double-booked)',
      );
    }
  }
}
