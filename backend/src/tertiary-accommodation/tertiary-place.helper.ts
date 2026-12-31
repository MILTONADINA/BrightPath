/**
 * Whether a bed may be taken (feature 06 FR-015, FR-019), decided inside the
 * tenant's accommodation lock. Returns the recorded row of an exact repeat.
 */
import { ConflictException } from '@nestjs/common';
import type { hostel_rooms, Prisma, university_hostels } from '@prisma/client';
import { exactInsensitive } from '../common/exact-identifier.helper';
import { HELD_ALLOCATION } from './tertiary-accommodation.helper';
import { asDate } from './tertiary-residency.helper';
import { HELD_BOUND, sharesDays, type Stay } from './tertiary-stay.helper';

type Tx = Prisma.TransactionClient;

interface Wanted {
  tenantId: string;
  room: hostel_rooms & { university_hostels: university_hostels };
  bed: string;
  studentId: string;
  enrolmentId: string;
  semesterId?: string;
  stay: Stay;
}

function assertOpen({ room }: Wanted): void {
  if (!room.university_hostels.is_active) {
    throw new ConflictException('The hostel is retired.');
  }
  if (room.is_available === false) {
    throw new ConflictException('The room is closed.');
  }
}

/**
 * Every allocation has days: a semester allocation takes its semester's own.
 * Both kinds pass the same overlap rule, under the accommodation lock.
 */
export async function takePlace(tx: Tx, wanted: Wanted) {
  const { tenantId, room, bed, studentId, enrolmentId, stay } = wanted;
  const { semesterId } = wanted;
  const repeated = await tx.hostel_allocations.findFirst({
    where: {
      tenant_id: tenantId,
      hostel_room_id: room.id,
      student_program_enrollment_id: enrolmentId,
      bed_number: bed,
      ...(semesterId
        ? { semester_id: semesterId }
        : {
            semester_id: null,
            stay_starts_on: asDate(stay.from),
            stay_ends_on: asDate(stay.to),
          }),
      ...HELD_ALLOCATION,
    },
  });
  if (repeated) return repeated;
  if (semesterId) {
    await assertSemesterPlaceFree(tx, wanted, semesterId);
  } else {
    assertOpen(wanted);
  }
  await assertDatedPlaceFree(tx, { tenantId, room, bed, studentId, stay });
  return null;
}

async function assertSemesterPlaceFree(
  tx: Tx,
  wanted: Wanted,
  semesterId: string,
): Promise<void> {
  const { tenantId, room, bed, studentId } = wanted;
  const existing = await tx.hostel_allocations.findFirst({
    where: {
      tenant_id: tenantId,
      semester_id: semesterId,
      student_program_enrollments: { student_id: studentId },
      ...HELD_ALLOCATION,
    },
    select: { id: true },
  });
  if (existing) {
    throw new ConflictException(
      'The learner already holds a bed for the semester.',
    );
  }
  assertOpen(wanted);
  // The bed is looked for among every row of the semester, released ones
  // too: the unique key on (room, bed, semester) keeps a vacated bed taken.
  const inRoom = {
    tenant_id: tenantId,
    hostel_room_id: room.id,
    semester_id: semesterId,
  };
  const taken = await tx.hostel_allocations.findFirst({
    where: { ...inRoom, bed_number: exactInsensitive(bed) },
    select: { id: true },
  });
  if (taken) {
    throw new ConflictException(
      'That bed is already allocated for the semester.',
    );
  }
  const held = await tx.hostel_allocations.count({
    where: { ...inRoom, ...HELD_ALLOCATION },
  });
  if (held >= room.capacity) {
    throw new ConflictException('The room is full for the semester.');
  }
}

async function assertDatedPlaceFree(
  tx: Tx,
  place: {
    tenantId: string;
    room: { id: string; capacity: number };
    bed: string;
    studentId: string;
    stay: Stay;
  },
): Promise<void> {
  const held = async (where: Prisma.hostel_allocationsWhereInput) => {
    const rows = await tx.hostel_allocations.findMany({
      where: { tenant_id: place.tenantId, ...where, ...HELD_ALLOCATION },
      select: { bed_number: true, stay_starts_on: true, stay_ends_on: true },
      take: HELD_BOUND + 1,
    });
    if (rows.length > HELD_BOUND) {
      throw new ConflictException('Too many open stays to decide.');
    }
    return rows.filter((row) => sharesDays(row, place.stay));
  };
  const own = await held({
    student_program_enrollments: { student_id: place.studentId },
  });
  if (own.length > 0) {
    throw new ConflictException(
      'The learner already has a stay over some of those days.',
    );
  }
  const inRoom = await held({ hostel_room_id: place.room.id });
  if (inRoom.some((row) => row.bed_number?.toUpperCase() === place.bed)) {
    throw new ConflictException('That bed is taken over some of those days.');
  }
  if (inRoom.length >= place.room.capacity) {
    throw new ConflictException('The room is full over those days.');
  }
}
