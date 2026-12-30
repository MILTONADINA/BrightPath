import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { exactInsensitive } from '../common/exact-identifier.helper';
import {
  createdAtCursorArgs,
  decodeCreatedAtCursor,
  toCursorPage,
} from '../common/keyset-pagination.helper';
import { PrismaService } from '../prisma/prisma.service';
import type {
  TertiaryAllocateBedDto,
  AllocationListQueryDto,
} from './dto/tertiary-accommodation.dto';
import type {
  HostelAllocationPageDto,
  HostelAllocationViewDto,
} from './dto/tertiary-accommodation-response.dto';
import type { AccommodationActor } from './tertiary-accommodation.actor';
import {
  accommodationWrite,
  findRoom,
  HELD_ALLOCATION,
  hostelScope,
  recordAccommodationFact,
} from './tertiary-accommodation.helper';
import { allocationView } from './tertiary-accommodation.view';
import { lockActiveLearner } from './tertiary-allocation-learner.helper';

/** Feature 06 FR-015 (J104): allocating a bed and reading allocations. */
@Injectable()
export class TertiaryAllocationsService {
  constructor(private readonly prisma: PrismaService) {}

  async allocate(
    actor: AccommodationActor,
    dto: TertiaryAllocateBedDto,
  ): Promise<HostelAllocationViewDto> {
    const bed = dto.bed_number.trim().toUpperCase();
    return accommodationWrite(this.prisma, actor.tenantId, async (tx) => {
      const room = await findRoom(tx, actor, dto.room_id);
      const hostel = room.university_hostels;
      const semester = await tx.semesters.findFirst({
        where: { id: dto.semester_id, tenant_id: actor.tenantId },
        select: { id: true },
      });
      if (!semester) throw new NotFoundException('Semester not found');
      const { studentId } = await lockActiveLearner(
        tx,
        actor.tenantId,
        hostel.organization_id,
        dto.student_program_enrollment_id,
      );
      const existing = await tx.hostel_allocations.findFirst({
        where: {
          tenant_id: actor.tenantId,
          semester_id: semester.id,
          student_program_enrollments: { student_id: studentId },
          ...HELD_ALLOCATION,
        },
      });
      if (existing) {
        const repeat =
          existing.hostel_room_id === room.id &&
          existing.bed_number === bed &&
          existing.student_program_enrollment_id ===
            dto.student_program_enrollment_id;
        if (repeat) return allocationView(existing, hostel.id);
        throw new ConflictException(
          'The learner already holds a bed for the semester.',
        );
      }
      if (!hostel.is_active) {
        throw new ConflictException('The hostel is retired.');
      }
      if (room.is_available === false) {
        throw new ConflictException('The room is closed.');
      }
      // The bed is looked for among every row of the semester, released ones
      // too: the unique key on (room, bed, semester) keeps a vacated bed taken.
      const inRoom = {
        tenant_id: actor.tenantId,
        hostel_room_id: room.id,
        semester_id: semester.id,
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
      // The legacy money columns are not a ledger (FR-016): their database
      // defaults are overridden with nulls and nothing writes them again.
      const created = await tx.hostel_allocations.create({
        data: {
          tenant_id: actor.tenantId,
          hostel_room_id: room.id,
          student_program_enrollment_id: dto.student_program_enrollment_id,
          semester_id: semester.id,
          bed_number: bed,
          status: 'allocated',
          payment_status: null,
          amount_paid: null,
        },
      });
      await recordAccommodationFact(tx, actor, {
        schoolId: hostel.organization_id,
        action: 'tertiary.hostel_allocation.allocated',
        resourceType: 'HostelAllocation',
        resourceId: created.id,
        changes: { bed_number: bed },
      });
      return allocationView(created, hostel.id);
    });
  }

  async list(
    actor: AccommodationActor,
    query: AllocationListQueryDto,
  ): Promise<HostelAllocationPageDto> {
    const limit = query.limit ?? 50;
    const where: Prisma.hostel_allocationsWhereInput = {
      tenant_id: actor.tenantId,
      hostel_rooms: {
        tenant_id: actor.tenantId,
        ...(query.hostel_id ? { hostel_id: query.hostel_id } : {}),
        university_hostels: hostelScope(actor),
      },
      ...(query.semester_id ? { semester_id: query.semester_id } : {}),
      ...(query.status ? { status: query.status } : {}),
    };
    const [rows, total] = await Promise.all([
      this.prisma.hostel_allocations.findMany({
        where,
        include: {
          hostel_rooms: { select: { hostel_id: true } },
          student_program_enrollments: {
            select: {
              registration_number: true,
              students: { select: { first_name: true, last_name: true } },
            },
          },
        },
        orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
        take: limit + 1,
        ...createdAtCursorArgs(decodeCreatedAtCursor(query.after)),
      }),
      this.prisma.hostel_allocations.count({ where }),
    ]);
    const page = toCursorPage(rows, limit, total);
    return {
      data: page.data.map((row) => {
        const learner = row.student_program_enrollments;
        return {
          ...allocationView(row, row.hostel_rooms.hostel_id),
          ...(learner?.students && {
            learner_name: `${learner.students.first_name} ${learner.students.last_name}`,
            registration_number: learner.registration_number,
          }),
        };
      }),
      meta: page.meta,
      pagination: 'LIVE_KEYSET',
    };
  }
}
