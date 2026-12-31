import { ConflictException } from '@nestjs/common';
import type {
  hostel_changes,
  Prisma,
  university_hostels,
} from '@prisma/client';
import { HELD_ALLOCATION } from './tertiary-accommodation.helper';

type Tx = Prisma.TransactionClient;

/** Writes an approved change; the caller holds the lock and the transaction. */
export async function applyHostelChange(
  tx: Tx,
  tenantId: string,
  hostel: university_hostels,
  change: hostel_changes,
): Promise<void> {
  const data: Prisma.university_hostelsUncheckedUpdateInput = {
    version: (hostel.version ?? 0) + 1,
    updated_at: new Date(),
  };
  const own = { tenant_id: tenantId, hostel_id: hostel.id };
  if (change.kind === 'amend') {
    for (const key of [
      'hostel_name',
      'hostel_type',
      'location',
      'mess_attached',
    ] as const) {
      if (change[key] !== null && change[key] !== undefined) {
        Object.assign(data, { [key]: change[key] });
      }
    }
  } else if (change.kind === 'retire' || change.kind === 'reopen') {
    if (change.kind === 'retire') {
      await refuseIfLived(tx, 'The hostel', {
        tenant_id: tenantId,
        hostel_rooms: { is: { hostel_id: hostel.id } },
      });
    }
    data.is_active = change.kind === 'reopen';
  } else if (change.kind === 'room_add') {
    const room_number = change.room_number as string;
    if (await tx.hostel_rooms.findFirst({ where: { ...own, room_number } })) {
      throw new ConflictException('The room number is already in use.');
    }
    const capacity = change.capacity as number;
    await tx.hostel_rooms.create({
      data: {
        ...own,
        room_number,
        capacity,
        floor: change.floor,
        block: change.block,
        room_type: change.room_type,
        current_occupants: 0,
        is_available: true,
      },
    });
    data.total_rooms = (hostel.total_rooms ?? 0) + 1;
    data.total_capacity = (hostel.total_capacity ?? 0) + capacity;
  } else {
    const room = await tx.hostel_rooms.findFirst({
      where: { ...own, id: change.room_id as string },
    });
    if (!room) throw new ConflictException('The room no longer exists.');
    const available = change.kind === 'room_reopen';
    if ((room.is_available !== false) === available) return;
    if (!available) {
      await refuseIfLived(tx, 'The room', {
        tenant_id: tenantId,
        hostel_room_id: room.id,
      });
    }
    await tx.hostel_rooms.update({
      where: { id: room.id, tenant_id: tenantId },
      data: { is_available: available, updated_at: new Date() },
    });
    data.total_capacity =
      (hostel.total_capacity ?? 0) +
      (available ? room.capacity : -room.capacity);
  }
  await tx.university_hostels.update({
    where: { id: hostel.id, tenant_id: tenantId },
    data,
  });
}

/** Living learners are never housed out by a change to the hostel. */
async function refuseIfLived(
  tx: Tx,
  subject: string,
  where: Prisma.hostel_allocationsWhereInput,
): Promise<void> {
  const held = await tx.hostel_allocations.count({
    where: { ...where, ...HELD_ALLOCATION },
  });
  if (held > 0) {
    throw new ConflictException(
      `${subject} still has ${held} allocated or resident learners.`,
    );
  }
}
