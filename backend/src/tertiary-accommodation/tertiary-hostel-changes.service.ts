import {
  createdAtCursorArgs,
  decodeCreatedAtCursor,
  toCursorPage,
} from '../common/keyset-pagination.helper';
import type { AccommodationPageQueryDto } from './dto/tertiary-accommodation.dto';
import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import type {
  HostelChangePageDto,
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
import { assertFieldsOfKind, changeView } from './tertiary-hostel-changes.view';
import { applyHostelChange } from './tertiary-hostel-changes.apply';
import {
  assertReviewed,
  assertSecondPerson,
  awaitingApproval,
} from './tertiary-stay.helper';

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
      assertFieldsOfKind(dto);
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
      return changeView(created, hostel.hostel_name);
    });
  }

  async waiting(
    actor: AccommodationActor,
    query: AccommodationPageQueryDto = {},
  ): Promise<HostelChangePageDto> {
    const limit = query.limit ?? 50;
    const where = { ...hostelScope(actor), decision: null };
    const [rows, total] = await Promise.all([
      this.prisma.hostel_changes.findMany({
        where,
        orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
        take: limit + 1,
        ...createdAtCursorArgs(decodeCreatedAtCursor(query.after)),
      }),
      this.prisma.hostel_changes.count({ where }),
    ]);
    const page = toCursorPage(rows, limit, total);
    const hostels = await this.prisma.university_hostels.findMany({
      where: {
        ...hostelScope(actor),
        id: { in: page.data.map((row) => row.hostel_id) },
      },
      select: { id: true, hostel_name: true },
      take: 100,
    });
    const names = new Map(hostels.map((h) => [h.id, h.hostel_name]));
    return {
      data: page.data.map((row) =>
        changeView(row, names.get(row.hostel_id) ?? ''),
      ),
      meta: page.meta,
      pagination: 'LIVE_KEYSET',
    };
  }

  decide(
    actor: AccommodationActor,
    changeId: string,
    approve: boolean,
    reviewed?: number,
  ) {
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
        assertReviewed(change.base_version, reviewed ?? -1);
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
      return changeView(decided, hostel.hostel_name);
    });
  }
}
