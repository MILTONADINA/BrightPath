import { BadRequestException } from '@nestjs/common';
import { Prisma } from '@prisma/client';

/**
 * Columns present in the applied alumni_event_registrations contract.
 * `created_at` is in schema.prisma but its migration is not live yet, so every
 * read/write projection must remain explicit until the applied DDL catches up.
 */
export const ALUMNI_EVENT_REGISTRATION_LIVE_SELECT = {
  id: true,
  event_id: true,
  alumni_id: true,
  registration_date: true,
  attendance_status: true,
  updated_at: true,
  tenant_id: true,
} as const;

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
  args: {
    alumniId: string;
    eventId: string;
    tenantId: string;
    maxAttendees: number | null;
  },
) {
  const { alumniId, eventId, tenantId, maxAttendees } = args;
  const existing = await tx.alumni_event_registrations.findFirst({
    where: { alumni_id: alumniId, event_id: eventId },
    select: { id: true, attendance_status: true },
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
      select: ALUMNI_EVENT_REGISTRATION_LIVE_SELECT,
    });
  }
  return tx.alumni_event_registrations.create({
    data: {
      alumni_id: alumniId,
      event_id: eventId,
      tenant_id: tenantId,
      attendance_status: 'registered',
    },
    select: ALUMNI_EVENT_REGISTRATION_LIVE_SELECT,
  });
}
