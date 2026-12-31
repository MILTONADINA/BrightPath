import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { Prisma } from '@prisma/client';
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
  hostelScope,
  recordAccommodationFact,
} from './tertiary-accommodation.helper';
import { awaitingApproval, stayOf, type Stay } from './tertiary-stay.helper';
import { takePlace } from './tertiary-place.helper';
import { asDate } from './tertiary-residency.helper';
import {
  allocationNames,
  allocationView,
  calendarDay,
} from './tertiary-accommodation.view';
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
    const planned = stayOf(dto);
    return accommodationWrite(this.prisma, actor.tenantId, async (tx) => {
      const room = await findRoom(tx, actor, dto.room_id);
      const hostel = room.university_hostels;
      const semester = dto.semester_id
        ? await tx.semesters.findFirst({
            where: { id: dto.semester_id, tenant_id: actor.tenantId },
            select: { id: true, start_date: true, end_date: true },
          })
        : null;
      if (dto.semester_id && !semester) {
        throw new NotFoundException('Semester not found');
      }
      if (awaitingApproval(hostel)) {
        throw new ConflictException('The hostel is not approved yet.');
      }
      // A semester allocation takes the semester's own days.
      const stay = semester
        ? {
            from: calendarDay(semester.start_date) as string,
            to: calendarDay(semester.end_date) as string,
          }
        : (planned as Stay);
      const { studentId } = await lockActiveLearner(
        tx,
        actor.tenantId,
        hostel.organization_id,
        dto.student_program_enrollment_id,
      );
      const repeated = await takePlace(tx, {
        tenantId: actor.tenantId,
        room,
        bed,
        studentId,
        enrolmentId: dto.student_program_enrollment_id,
        semesterId: semester?.id,
        stay,
      });
      if (repeated) return allocationView(repeated, hostel.id);
      // The legacy money columns are not a ledger (FR-016): their database
      // defaults are overridden with nulls and nothing writes them again.
      const created = await tx.hostel_allocations.create({
        data: {
          tenant_id: actor.tenantId,
          hostel_room_id: room.id,
          student_program_enrollment_id: dto.student_program_enrollment_id,
          semester_id: semester?.id ?? null,
          stay_starts_on: asDate(stay.from),
          stay_ends_on: asDate(stay.to),
          drafted_by: actor.actorId,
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
          hostel_rooms: {
            select: {
              hostel_id: true,
              room_number: true,
              university_hostels: { select: { hostel_name: true } },
            },
          },
          student_program_enrollments: {
            select: {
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
      data: page.data.map((row) => ({
        ...allocationView(row, row.hostel_rooms.hostel_id),
        ...allocationNames(row),
      })),
      meta: page.meta,
      pagination: 'LIVE_KEYSET',
    };
  }
}
