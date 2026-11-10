import { ConflictException, NotFoundException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { EXAM_CALENDAR_ID } from './university-exam-clock.helper';
import {
  assertExamVenueSchedulable,
  localWallTimeToInstant,
} from './university-exam-venue-safety.helper';
import { tenantTimezone } from './university-exam-schedule.helper';

/** Staff whose authority still covers an invigilation (not ended or lapsed). */
export const INVIGILATOR_STAFF_STATUSES = [
  'active',
  'probation',
  'on_leave',
] as const;

export interface PublishableSlot {
  id: string;
  exam_venue_id: string | null;
  exam_date: Date | null;
  start_time: Date | null;
  end_time: Date | null;
  school_timezone: string | null;
  calendar_id: string | null;
  start_instant: Date | null;
  end_instant: Date | null;
}

/**
 * FR-007 publication-time revalidation. A slot drafted earlier is published only
 * when its school timezone and calendar still match, its canonical interval
 * still recomputes to the stored instants, its venue still passes FR-009, and
 * every assigned invigilator still holds staff authority. A stale reference
 * returns a conflict and nothing is published.
 */
export async function assertScheduleCurrent(
  db: Prisma.TransactionClient,
  tenantId: string,
  slot: PublishableSlot,
): Promise<void> {
  if (
    !slot.exam_date ||
    !slot.start_time ||
    !slot.end_time ||
    !slot.start_instant ||
    !slot.end_instant ||
    !slot.school_timezone ||
    !slot.calendar_id
  ) {
    throw new ConflictException('Slot has no canonical schedule to publish');
  }
  const timezone = await tenantTimezone(db, tenantId);
  if (
    timezone !== slot.school_timezone ||
    slot.calendar_id !== EXAM_CALENDAR_ID
  ) {
    throw new ConflictException(
      'School timezone or calendar changed after drafting; slot is stale',
    );
  }
  const day = slot.exam_date.toISOString().slice(0, 10);
  const startClock = slot.start_time.toISOString().slice(11, 19);
  const endClock = slot.end_time.toISOString().slice(11, 19);
  const start = localWallTimeToInstant(day, startClock, timezone);
  const end = localWallTimeToInstant(day, endClock, timezone);
  if (
    start.getTime() !== slot.start_instant.getTime() ||
    end.getTime() !== slot.end_instant.getTime()
  ) {
    throw new ConflictException(
      'Canonical interval no longer matches the slot',
    );
  }
  if (slot.exam_venue_id) {
    try {
      await assertExamVenueSchedulable(db, tenantId, {
        exam_venue_id: slot.exam_venue_id,
        exam_date: day,
        start_time: startClock,
        end_time: endClock,
      });
    } catch (error) {
      if (error instanceof NotFoundException) {
        throw new ConflictException('Exam venue reference is stale');
      }
      throw error;
    }
  }
  await assertInvigilatorsCurrent(db, tenantId, slot.id);
}

async function assertInvigilatorsCurrent(
  db: Prisma.TransactionClient,
  tenantId: string,
  slotId: string,
): Promise<void> {
  const rows = await db.university_exam_invigilators.findMany({
    where: {
      tenant_id: tenantId,
      tertiary_exam_timetable_id: slotId,
      staff_id: { not: null },
    },
    select: { staff_id: true },
    take: 100,
  });
  const staffIds = [
    ...new Set(rows.map((row) => row.staff_id).filter((v): v is string => !!v)),
  ];
  if (staffIds.length === 0) return;
  const current = await db.staff.findMany({
    // prisma-scan-allow-unbounded: bounded by the staff_id set from the take:100 invigilator rows above.
    where: {
      id: { in: staffIds },
      tenant_id: tenantId,
      deleted_at: null,
      employment_status: { in: [...INVIGILATOR_STAFF_STATUSES] },
    },
    select: { id: true },
  });
  if (current.length !== staffIds.length) {
    throw new ConflictException(
      'An assigned invigilator no longer holds staff authority; slot is stale',
    );
  }
}
