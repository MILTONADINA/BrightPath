/**
 * Date and occupancy rules of check-in and check-out (feature 06 FR-015).
 */
import { BadRequestException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { resolveTenantLocalDate } from '../common/tenant-timezone.util';

type Tx = Prisma.TransactionClient;

/** A YYYY-MM-DD day as the UTC midnight that a `@db.Date` column stores. */
export const asDate = (day: string) => new Date(`${day}T00:00:00.000Z`);

/** An observed arrival or departure cannot be later than the school's day. */
export async function assertNotFuture(
  tx: Tx,
  tenantId: string,
  day: string,
  message: string,
): Promise<void> {
  if (day > (await resolveTenantLocalDate(tx, tenantId))) {
    throw new BadRequestException(message);
  }
}

/** Occupancy is recounted from the checked-in rows, never incremented. */
export async function recountOccupancy(
  tx: Tx,
  tenantId: string,
  room: { id: string; hostel_id: string },
): Promise<void> {
  const resident = { tenant_id: tenantId, status: 'checked_in' };
  const inRoom = await tx.hostel_allocations.count({
    where: { ...resident, hostel_room_id: room.id },
  });
  const inHostel = await tx.hostel_allocations.count({
    where: { ...resident, hostel_rooms: { hostel_id: room.hostel_id } },
  });
  await tx.hostel_rooms.update({
    where: { id: room.id, tenant_id: tenantId },
    data: { current_occupants: inRoom, updated_at: new Date() },
  });
  await tx.university_hostels.update({
    where: { id: room.hostel_id, tenant_id: tenantId },
    data: { current_occupancy: inHostel, updated_at: new Date() },
  });
}
