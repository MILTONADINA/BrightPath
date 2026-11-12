import { PrismaService } from '../prisma/prisma.service';

/**
 * Display names for the slots of one view page (FR-013, US-89.6 screen-reader labels
 * such as "Mathematics, Room 4, 08:00 to 08:40").
 *
 * Each name is resolved by ONE batched read per table, predicated on the caller's
 * tenant AND school, mirroring the publish-time validation rules:
 * - a room is a facility of this tenant whose organization_id is exactly the school
 *   (a NULL school is never a wildcard);
 * - a subject is a subject of this tenant that is either tenant-wide (no department)
 *   or belongs to a department of this school.
 * Anything outside that scope resolves to null, never to a foreign name.
 */
export interface TimetableSlotNames {
  subjects: ReadonlyMap<string, string>;
  rooms: ReadonlyMap<string, string>;
}

interface NamedSlotRef {
  subject_id: string;
  room_id: string | null;
}

const unique = (values: readonly (string | null)[]) => [
  ...new Set(values.filter((v): v is string => typeof v === 'string')),
];

export async function resolveTimetableSlotNames(
  prisma: PrismaService,
  tenantId: string,
  org: string,
  slots: readonly NamedSlotRef[],
): Promise<TimetableSlotNames> {
  const subjectIds = unique(slots.map((s) => s.subject_id));
  const roomIds = unique(slots.map((s) => s.room_id));
  const [subjects, rooms] = await Promise.all([
    subjectIds.length === 0
      ? []
      : prisma.subjects.findMany({
          where: {
            id: { in: subjectIds },
            tenant_id: tenantId,
            OR: [
              { department_id: null },
              {
                departments: { tenant_id: tenantId, organization_id: org },
              },
            ],
          },
          select: { id: true, name: true },
          take: subjectIds.length,
        }),
    roomIds.length === 0
      ? []
      : prisma.facilities.findMany({
          where: {
            id: { in: roomIds },
            tenant_id: tenantId,
            organization_id: org,
          },
          select: { id: true, name: true },
          take: roomIds.length,
        }),
  ]);
  return {
    subjects: new Map(subjects.map((s) => [s.id, s.name])),
    rooms: new Map(rooms.map((r) => [r.id, r.name])),
  };
}

/** A slot with its nullable display names; an unresolved or foreign id stays null. */
export function withTimetableSlotNames<T extends NamedSlotRef>(
  slot: T,
  names: TimetableSlotNames,
): T & { subject_name: string | null; room_name: string | null } {
  return {
    ...slot,
    subject_name: names.subjects.get(slot.subject_id) ?? null,
    room_name: slot.room_id ? (names.rooms.get(slot.room_id) ?? null) : null,
  };
}
