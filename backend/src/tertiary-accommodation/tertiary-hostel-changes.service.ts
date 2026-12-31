import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { hostel_changes } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import type {
  HostelChangeViewDto,
  ProposeHostelChangeDto,
} from './dto/tertiary-hostel-change.dto';
import type { AccommodationActor } from './tertiary-accommodation.actor';
import {
  accommodationWrite,
  findHostel,
  hostelScope,
  recordAccommodationFact,
} from './tertiary-accommodation.helper';
import { applyHostelChange } from './tertiary-hostel-changes.apply';
import { assertSecondPerson, awaitingApproval } from './tertiary-stay.helper';

/**
 * Feature 06 FR-019 (J088): an approved hostel changes only when a second
 * person approves a drafter's proposal made on the version still in force.
 */
@Injectable()
export class TertiaryHostelChangesService {
  constructor(private readonly prisma: PrismaService) {}

  propose(
    actor: AccommodationActor,
    hostelId: string,
    dto: ProposeHostelChangeDto,
  ) {
    return accommodationWrite(this.prisma, actor.tenantId, async (tx) => {
      const hostel = await findHostel(tx, actor, hostelId);
      if (awaitingApproval(hostel)) {
        throw new ConflictException(
          'This hostel is still a draft: change it directly.',
        );
      }
      let roomNumber = dto.room_number;
      if (dto.kind === 'room_close' || dto.kind === 'room_reopen') {
        const room = await tx.hostel_rooms.findFirst({
          where: {
            id: dto.room_id,
            tenant_id: actor.tenantId,
            hostel_id: hostel.id,
          },
        });
        if (!room) throw new NotFoundException('Room not found');
        roomNumber = room.room_number;
      }
      const fact =
        dto.kind === 'amend'
          ? 'details'
          : dto.kind === 'retire' || dto.kind === 'reopen'
            ? 'status'
            : `room:${roomNumber}`;
      const open = await tx.hostel_changes.findFirst({
        where: {
          tenant_id: actor.tenantId,
          hostel_id: hostel.id,
          fact,
          decision: null,
        },
      });
      if (open) {
        throw new ConflictException(
          'A change to this is already waiting for a decision.',
        );
      }
      const created = await tx.hostel_changes.create({
        data: {
          ...dto,
          room_number: roomNumber ?? null,
          tenant_id: actor.tenantId,
          organization_id: hostel.organization_id,
          hostel_id: hostel.id,
          fact,
          base_version: hostel.version ?? 0,
          proposed_by: actor.actorId,
          decision: null,
        },
      });
      await recordAccommodationFact(tx, actor, {
        schoolId: hostel.organization_id,
        action: 'tertiary.hostel_change.proposed',
        resourceType: 'HostelChange',
        resourceId: created.id,
      });
      return view(created, hostel.hostel_name);
    });
  }

  async waiting(actor: AccommodationActor): Promise<HostelChangeViewDto[]> {
    const rows = await this.prisma.hostel_changes.findMany({
      where: { ...hostelScope(actor), decision: null },
      orderBy: [{ created_at: 'asc' }, { id: 'asc' }],
      take: 100,
    });
    const hostels = await this.prisma.university_hostels.findMany({
      where: {
        ...hostelScope(actor),
        id: { in: rows.map((row) => row.hostel_id) },
      },
      select: { id: true, hostel_name: true },
      take: 100,
    });
    const names = new Map(hostels.map((h) => [h.id, h.hostel_name]));
    return rows.map((row) => view(row, names.get(row.hostel_id) ?? ''));
  }

  decide(actor: AccommodationActor, changeId: string, approve: boolean) {
    return accommodationWrite(this.prisma, actor.tenantId, async (tx) => {
      const change = await tx.hostel_changes.findFirst({
        where: { id: changeId, ...hostelScope(actor) },
      });
      if (!change) throw new NotFoundException('Change not found');
      if (change.decision) {
        throw new ConflictException('This change is already decided.');
      }
      assertSecondPerson({ drafted_by: change.proposed_by }, actor.actorId);
      const hostel = await findHostel(tx, actor, change.hostel_id);
      if (approve) {
        if ((hostel.version ?? 0) !== change.base_version) {
          throw new ConflictException(
            'The hostel has changed since this was proposed: propose it again.',
          );
        }
        await applyHostelChange(tx, actor.tenantId, hostel, change);
      }
      const decided = await tx.hostel_changes.update({
        where: { id: change.id, tenant_id: actor.tenantId },
        data: {
          decision: approve ? 'approved' : 'rejected',
          decided_by: actor.actorId,
          decided_at: new Date(),
        },
      });
      await recordAccommodationFact(tx, actor, {
        schoolId: hostel.organization_id,
        action: `tertiary.hostel_change.${approve ? 'approved' : 'rejected'}`,
        resourceType: 'HostelChange',
        resourceId: change.id,
      });
      return view(decided, hostel.hostel_name);
    });
  }
}

function view(row: hostel_changes, hostelName: string): HostelChangeViewDto {
  const words: Record<string, string> = {
    amend: [
      row.hostel_name && `name: ${row.hostel_name}`,
      row.hostel_type && `kind: ${row.hostel_type}`,
      row.location && `location: ${row.location}`,
      typeof row.mess_attached === 'boolean' &&
        `mess attached: ${row.mess_attached ? 'yes' : 'no'}`,
    ]
      .filter(Boolean)
      .join(', '),
    retire: 'close the hostel',
    reopen: 'reopen the hostel',
    room_add: `add room ${row.room_number} (${row.capacity} places)`,
    room_close: `close room ${row.room_number}`,
    room_reopen: `reopen room ${row.room_number}`,
  };
  return {
    id: row.id,
    hostel_id: row.hostel_id,
    hostel_name: hostelName,
    kind: row.kind,
    summary: words[row.kind] ?? row.kind,
  };
}
