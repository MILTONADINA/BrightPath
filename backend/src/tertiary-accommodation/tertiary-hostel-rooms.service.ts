import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { hostel_rooms } from '@prisma/client';
import {
  createdAtCursorArgs,
  decodeCreatedAtCursor,
  toCursorPage,
} from '../common/keyset-pagination.helper';
import { PrismaService } from '../prisma/prisma.service';
import type {
  AccommodationPageQueryDto,
  AddRoomDto,
} from './dto/tertiary-accommodation.dto';
import type {
  HostelRoomPageDto,
  HostelRoomViewDto,
} from './dto/tertiary-accommodation-response.dto';
import type { AccommodationActor } from './tertiary-accommodation.actor';
import {
  accommodationWrite,
  findHostel,
  HELD_ALLOCATION,
  recordAccommodationFact,
} from './tertiary-accommodation.helper';
import { roomView } from './tertiary-accommodation.view';
import { touchDraft } from './tertiary-stay.helper';

function sameRoom(row: hostel_rooms, dto: AddRoomDto): boolean {
  return (
    row.capacity === dto.capacity &&
    (row.floor ?? null) === (dto.floor ?? null) &&
    (row.block ?? null) === (dto.block ?? null) &&
    (row.room_type ?? null) === (dto.room_type ?? null)
  );
}

/** Feature 06 FR-014 (J088): the rooms of a hostel. Rooms are never deleted. */
@Injectable()
export class TertiaryHostelRoomsService {
  constructor(private readonly prisma: PrismaService) {}

  async add(
    actor: AccommodationActor,
    hostelId: string,
    dto: AddRoomDto,
  ): Promise<HostelRoomViewDto> {
    return accommodationWrite(this.prisma, actor.tenantId, async (tx) => {
      const hostel = await findHostel(tx, actor, hostelId);
      const existing = await tx.hostel_rooms.findFirst({
        where: {
          tenant_id: actor.tenantId,
          hostel_id: hostel.id,
          room_number: dto.room_number,
        },
      });
      if (existing) {
        if (sameRoom(existing, dto)) return roomView(existing);
        throw new ConflictException('The room number is already in use.');
      }
      if (!hostel.is_active) {
        throw new ConflictException('The hostel is retired.');
      }
      await touchDraft(tx, actor, hostel);
      const created = await tx.hostel_rooms.create({
        data: {
          tenant_id: actor.tenantId,
          hostel_id: hostel.id,
          room_number: dto.room_number,
          capacity: dto.capacity,
          floor: dto.floor ?? null,
          block: dto.block ?? null,
          room_type: dto.room_type ?? null,
          current_occupants: 0,
          is_available: true,
        },
      });
      await tx.university_hostels.update({
        where: { id: hostel.id, tenant_id: actor.tenantId },
        data: {
          total_rooms: { increment: 1 },
          total_capacity: { increment: dto.capacity },
          updated_at: new Date(),
        },
      });
      await recordAccommodationFact(tx, actor, {
        schoolId: hostel.organization_id,
        action: 'tertiary.hostel_room.added',
        resourceType: 'HostelRoom',
        resourceId: created.id,
      });
      return roomView(created);
    });
  }

  close(
    actor: AccommodationActor,
    hostelId: string,
    roomId: string,
  ): Promise<HostelRoomViewDto> {
    return this.setAvailable(actor, hostelId, roomId, false);
  }

  reopen(
    actor: AccommodationActor,
    hostelId: string,
    roomId: string,
  ): Promise<HostelRoomViewDto> {
    return this.setAvailable(actor, hostelId, roomId, true);
  }

  async list(
    actor: AccommodationActor,
    hostelId: string,
    query: AccommodationPageQueryDto,
  ): Promise<HostelRoomPageDto> {
    const hostel = await findHostel(this.prisma, actor, hostelId);
    const limit = query.limit ?? 50;
    const where = { tenant_id: actor.tenantId, hostel_id: hostel.id };
    const [rows, total] = await Promise.all([
      this.prisma.hostel_rooms.findMany({
        where,
        orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
        take: limit + 1,
        ...createdAtCursorArgs(decodeCreatedAtCursor(query.after)),
      }),
      this.prisma.hostel_rooms.count({ where }),
    ]);
    const page = toCursorPage(rows, limit, total);
    return {
      data: page.data.map(roomView),
      meta: page.meta,
      pagination: 'LIVE_KEYSET',
    };
  }

  private setAvailable(
    actor: AccommodationActor,
    hostelId: string,
    roomId: string,
    available: boolean,
  ): Promise<HostelRoomViewDto> {
    return accommodationWrite(this.prisma, actor.tenantId, async (tx) => {
      const hostel = await findHostel(tx, actor, hostelId);
      const room = await tx.hostel_rooms.findFirst({
        where: {
          id: roomId,
          tenant_id: actor.tenantId,
          hostel_id: hostel.id,
        },
      });
      if (!room) throw new NotFoundException('Room not found');
      if ((room.is_available !== false) === available) return roomView(room);
      await touchDraft(tx, actor, hostel);
      if (!available) {
        const held = await tx.hostel_allocations.count({
          where: {
            tenant_id: actor.tenantId,
            hostel_room_id: room.id,
            ...HELD_ALLOCATION,
          },
        });
        if (held > 0) {
          throw new ConflictException(
            `The room still has ${held} allocated or resident learners.`,
          );
        }
      }
      const changed = await tx.hostel_rooms.update({
        where: { id: room.id, tenant_id: actor.tenantId },
        data: { is_available: available, updated_at: new Date() },
      });
      await tx.university_hostels.update({
        where: { id: hostel.id, tenant_id: actor.tenantId },
        data: {
          total_capacity: available
            ? { increment: room.capacity }
            : { decrement: room.capacity },
          updated_at: new Date(),
        },
      });
      await recordAccommodationFact(tx, actor, {
        schoolId: hostel.organization_id,
        action: available
          ? 'tertiary.hostel_room.reopened'
          : 'tertiary.hostel_room.closed',
        resourceType: 'HostelRoom',
        resourceId: room.id,
      });
      return roomView(changed);
    });
  }
}
