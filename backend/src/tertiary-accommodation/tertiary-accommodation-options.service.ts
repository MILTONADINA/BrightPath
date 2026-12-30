import { Injectable } from '@nestjs/common';
import {
  createdAtCursorArgs,
  decodeCreatedAtCursor,
  toCursorPage,
} from '../common/keyset-pagination.helper';
import { PrismaService } from '../prisma/prisma.service';
import type { AccommodationPageQueryDto } from './dto/tertiary-accommodation.dto';
import type {
  AllocationOptionsDto,
  HostelPageDto,
} from './dto/tertiary-accommodation-options.dto';
import type { AccommodationActor } from './tertiary-accommodation.actor';
import { findHostel, hostelScope } from './tertiary-accommodation.helper';
import { calendarDay, hostelView } from './tertiary-accommodation.view';

const SEMESTERS = 50;

/** Feature 06 FR-018: the reads that let a screen choose, never type an id. */
@Injectable()
export class TertiaryAccommodationOptionsService {
  constructor(private readonly prisma: PrismaService) {}

  async hostels(
    actor: AccommodationActor,
    query: AccommodationPageQueryDto,
  ): Promise<HostelPageDto> {
    const limit = query.limit ?? 50;
    const where = hostelScope(actor);
    const [rows, total] = await Promise.all([
      this.prisma.university_hostels.findMany({
        where,
        orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
        take: limit + 1,
        ...createdAtCursorArgs(decodeCreatedAtCursor(query.after)),
      }),
      this.prisma.university_hostels.count({ where }),
    ]);
    const page = toCursorPage(rows, limit, total);
    return {
      data: page.data.map(hostelView),
      meta: page.meta,
      pagination: 'LIVE_KEYSET',
    };
  }

  /** Active programme enrolments of live learners of the hostel's school. */
  async allocationOptions(
    actor: AccommodationActor,
    hostelId: string,
    query: AccommodationPageQueryDto,
  ): Promise<AllocationOptionsDto> {
    const hostel = await findHostel(this.prisma, actor, hostelId);
    const limit = query.limit ?? 50;
    const where = {
      tenant_id: actor.tenantId,
      status: 'active',
      students: {
        tenant_id: actor.tenantId,
        organization_id: hostel.organization_id,
        deleted_at: null,
      },
    };
    const [rows, total, semesters] = await Promise.all([
      this.prisma.student_program_enrollments.findMany({
        where,
        select: {
          id: true,
          created_at: true,
          registration_number: true,
          students: { select: { first_name: true, last_name: true } },
        },
        orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
        take: limit + 1,
        ...createdAtCursorArgs(decodeCreatedAtCursor(query.after)),
      }),
      this.prisma.student_program_enrollments.count({ where }),
      this.prisma.semesters.findMany({
        where: { tenant_id: actor.tenantId },
        select: {
          id: true,
          semester_name: true,
          start_date: true,
          end_date: true,
        },
        orderBy: [{ start_date: 'desc' }, { id: 'desc' }],
        take: SEMESTERS,
      }),
    ]);
    const page = toCursorPage(rows, limit, total);
    return {
      semesters: semesters.map((row) => ({
        id: row.id,
        semester_name: row.semester_name,
        start_date: calendarDay(row.start_date) ?? '',
        end_date: calendarDay(row.end_date) ?? '',
      })),
      data: page.data.map((row) => ({
        student_program_enrollment_id: row.id,
        registration_number: row.registration_number,
        learner_name: `${row.students.first_name} ${row.students.last_name}`,
      })),
      meta: page.meta,
      pagination: 'LIVE_KEYSET',
    };
  }
}
