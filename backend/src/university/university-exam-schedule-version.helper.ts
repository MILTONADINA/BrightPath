import { ConflictException, NotFoundException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { assertScheduleCurrent } from './university-exam-schedule-publish.helper';
import { assertModeCustodyDefined } from './university-exam-mode-custody.helper';

/** Upper bound on invigilator recipients per version; above it the version is split, never truncated. */
const MAX_VERSION_RECIPIENTS = 500;

interface TimedSlot {
  id: string;
  exam_venue_id: string | null;
  start_instant: Date | null;
  end_instant: Date | null;
}

function overlaps(a: TimedSlot, b: TimedSlot): boolean {
  if (
    !a.start_instant ||
    !a.end_instant ||
    !b.start_instant ||
    !b.end_instant
  ) {
    return false;
  }
  return (
    a.start_instant.getTime() < b.end_instant.getTime() &&
    b.start_instant.getTime() < a.end_instant.getTime()
  );
}

/** FR-012: two members of one version may not hold the same venue over overlapping intervals. */
function assertNoSelfVenueConflicts(slots: TimedSlot[]): void {
  for (let i = 0; i < slots.length; i += 1) {
    for (let j = i + 1; j < slots.length; j += 1) {
      const a = slots[i];
      const b = slots[j];
      if (
        a.exam_venue_id &&
        a.exam_venue_id === b.exam_venue_id &&
        overlaps(a, b)
      ) {
        throw new ConflictException(
          'Schedule version has a venue conflict between two slots; nothing published',
        );
      }
    }
  }
}

/** FR-012: a member may not collide with a slot already published in the same venue. */
async function assertNoPublishedVenueConflicts(
  tx: Prisma.TransactionClient,
  tenantId: string,
  slots: TimedSlot[],
): Promise<void> {
  const venueIds = [
    ...new Set(
      slots.map((s) => s.exam_venue_id).filter((v): v is string => !!v),
    ),
  ];
  if (venueIds.length === 0) return;
  const starts = slots.map((s) => s.start_instant?.getTime() ?? 0);
  const ends = slots.map((s) => s.end_instant?.getTime() ?? 0);
  const published = await tx.university_exam_timetable.findMany({
    where: {
      tenant_id: tenantId,
      published_at: { not: null },
      exam_venue_id: { in: venueIds },
      id: { notIn: slots.map((s) => s.id) },
      start_instant: { lt: new Date(Math.max(...ends)) },
      end_instant: { gt: new Date(Math.min(...starts)) },
    },
    select: { id: true },
    take: 100,
  });
  if (published.length > 0) {
    throw new ConflictException(
      'An exam venue is already published for an overlapping interval; nothing published',
    );
  }
}

async function invigilatorRecipients(
  tx: Prisma.TransactionClient,
  tenantId: string,
  slotIds: string[],
): Promise<string[]> {
  const rows = await tx.university_exam_invigilators.findMany({
    where: {
      tenant_id: tenantId,
      tertiary_exam_timetable_id: { in: slotIds },
      staff_id: { not: null },
    },
    select: { staff_id: true },
    take: MAX_VERSION_RECIPIENTS,
  });
  if (rows.length >= MAX_VERSION_RECIPIENTS) {
    throw new ConflictException(
      'Recipient set is too large for one schedule version; split the version',
    );
  }
  return [
    ...new Set(rows.map((r) => r.staff_id).filter((v): v is string => !!v)),
  ];
}

function memberOf(slot: TimedSlot & { id: string }) {
  if (!slot.start_instant || !slot.end_instant) {
    throw new ConflictException('Slot has no canonical interval to publish');
  }
  return {
    timetable_id: slot.id,
    exam_venue_id: slot.exam_venue_id,
    start_instant: slot.start_instant,
    end_instant: slot.end_instant,
  };
}

/**
 * FR-012 atomic publication. Runs inside the caller's serializable transaction:
 * every slot is revalidated (FR-007), the set is checked for venue conflicts,
 * the next immutable version is written with its members, the slots are marked
 * published, pending notification rows are written for the invigilators, and
 * the audit row is written. Any failure rolls all of it back, so no version,
 * publication or dispatchable notification is left behind.
 */
export async function publishScheduleVersionTx(
  tx: Prisma.TransactionClient,
  tenantId: string,
  userId: string,
  slotIds: string[],
  intentId: string,
) {
  // id is unique and slot_ids is unique and capped at 100 by the DTO, so the
  // read is bounded by the request itself and returns every requested slot.
  const slots = await tx.university_exam_timetable.findMany({
    where: { id: { in: slotIds }, tenant_id: tenantId },
    take: slotIds.length,
  });
  if (slots.length !== slotIds.length) {
    throw new NotFoundException('Exam timetable slot not found for tenant');
  }
  if (slots.some((s) => s.published_at)) {
    throw new ConflictException('A slot in this version is already published');
  }
  assertNoSelfVenueConflicts(slots);
  for (const slot of slots) {
    await assertScheduleCurrent(tx, tenantId, slot);
  }
  await assertNoPublishedVenueConflicts(tx, tenantId, slots);
  await assertModeCustodyDefined(tx, tenantId, slots);

  const latest = await tx.university_exam_schedule_versions.findFirst({
    where: { tenant_id: tenantId },
    orderBy: { version_number: 'desc' },
    select: { version_number: true },
  });
  const versionNumber = (latest?.version_number ?? 0) + 1;
  const recipients = await invigilatorRecipients(tx, tenantId, slotIds);

  const marked = await tx.university_exam_timetable.updateMany({
    where: { id: { in: slotIds }, tenant_id: tenantId, published_at: null },
    data: { published_at: new Date(), published_by: userId },
  });
  if (marked.count !== slotIds.length) {
    throw new ConflictException('Slot was published concurrently');
  }

  const version = await tx.university_exam_schedule_versions.create({
    data: {
      tenant_id: tenantId,
      version_number: versionNumber,
      intent_id: intentId,
      slot_count: slots.length,
      published_by: userId,
    },
  });
  await tx.university_exam_schedule_version_slots.createMany({
    data: slots.map((slot) => ({
      tenant_id: tenantId,
      schedule_version_id: version.id,
      ...memberOf(slot),
    })),
  });
  if (recipients.length > 0) {
    await tx.university_exam_publication_notifications.createMany({
      data: recipients.map((staffId) => ({
        tenant_id: tenantId,
        schedule_version_id: version.id,
        recipient_staff_id: staffId,
        dispatch_status: 'pending',
      })),
      skipDuplicates: true,
    });
  }
  await tx.security_audit_log.create({
    data: {
      tenant_id: tenantId,
      user_id: userId,
      event_type: 'university.exam_schedule_version.published',
      severity: 'info',
      description: 'Examination schedule version published',
      metadata: {
        version_number: versionNumber,
        slot_count: slots.length,
        notification_count: recipients.length,
      },
    },
  });
  return {
    id: version.id,
    schedule_version: versionNumber,
    slot_count: slots.length,
    replayed: false,
  };
}
