import { BadRequestException } from '@nestjs/common';
import { Prisma } from '@prisma/client';

/**
 * R65: capacity-checked, dedup-safe, cancel-reactivating alumni-event
 * registration, run inside a Serializable $transaction by the caller.
 *
 * - Capacity: rejects when active (non-cancelled) registrations already reach
 *   alumni_events.max_attendees (was previously unbounded — over-capacity).
 * - Cancel → re-register: the @@unique([event_id, alumni_id]) means a fresh
 *   insert after a cancel would hit P2002, and the old dedup guard matched the
 *   cancelled row and threw 'Already registered' forever. Reactivate the
 *   cancelled row instead (UPDATE back to 'registered').
 * - A genuinely-active duplicate still 400s.
 */
export async function registerForEventTx(
  tx: Prisma.TransactionClient,
  args: { alumniId: string; eventId: string; maxAttendees: number | null },
) {
  const { alumniId, eventId, maxAttendees } = args;
  const existing = await tx.alumni_event_registrations.findFirst({
    where: { alumni_id: alumniId, event_id: eventId },
  });
  const reactivating = !existing || existing.attendance_status === 'cancelled';
  if (maxAttendees != null && reactivating) {
    const active = await tx.alumni_event_registrations.count({
      where: { event_id: eventId, attendance_status: { not: 'cancelled' } },
    });
    if (active >= maxAttendees) {
      throw new BadRequestException('Event is at capacity');
    }
  }
  if (existing) {
    if (existing.attendance_status !== 'cancelled') {
      throw new BadRequestException('Already registered for this event');
    }
    return tx.alumni_event_registrations.update({
      where: { id: existing.id },
      data: { attendance_status: 'registered' },
    });
  }
  return tx.alumni_event_registrations.create({
    data: {
      alumni_id: alumniId,
      event_id: eventId,
      attendance_status: 'registered',
    },
  });
}
