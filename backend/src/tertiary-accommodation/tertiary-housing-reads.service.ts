import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  createdAtCursorArgs,
  decodeCreatedAtCursor,
  toCursorPage,
} from '../common/keyset-pagination.helper';
import type { AccommodationPageQueryDto } from './dto/tertiary-accommodation.dto';
import type { AccommodationActor } from './tertiary-accommodation.actor';
import { hostelScope } from './tertiary-accommodation.helper';
import { hostelView } from './tertiary-accommodation.view';

/**
 * The lists the housing screens choose from (feature 06 FR-019): the granted
 * schools, their hostels and their actively enrolled learners, by name.
 */
@Injectable()
export class TertiaryHousingReadsService {
  constructor(private readonly prisma: PrismaService) {}

  async hostels(
    actor: AccommodationActor,
    query: AccommodationPageQueryDto = {},
  ) {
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
      pagination: 'LIVE_KEYSET' as const,
    };
  }

  async options(
    actor: AccommodationActor,
    held: { drafts: string[]; approves: string[] },
    search?: string,
  ) {
    const schools = await this.prisma.organizations.findMany({
      where: { tenant_id: actor.tenantId, id: { in: actor.schools } },
      select: { id: true, name: true },
      orderBy: { name: 'asc' },
      take: 100,
    });
    const text = search?.trim();
    const contains = { contains: text, mode: 'insensitive' as const };
    const learners = held.drafts.length
      ? await this.prisma.student_program_enrollments.findMany({
          where: {
            tenant_id: actor.tenantId,
            status: 'active',
            students: {
              tenant_id: actor.tenantId,
              organization_id: { in: held.drafts },
              deleted_at: null,
              ...(text
                ? { OR: [{ first_name: contains }, { last_name: contains }] }
                : {}),
            },
          },
          select: {
            id: true,
            registration_number: true,
            students: {
              select: {
                first_name: true,
                last_name: true,
                organization_id: true,
              },
            },
          },
          orderBy: [{ registration_number: 'asc' }],
          take: 100,
        })
      : [];
    return {
      schools: schools.map((school) => ({
        id: school.id,
        label: school.name,
      })),
      learners: learners.map((row) => ({
        id: row.id,
        label: `${row.students.first_name} ${row.students.last_name} (${row.registration_number})`,
        school_id: row.students.organization_id ?? '',
      })),
      can_draft: held.drafts.length > 0,
      can_approve: held.approves.length > 0,
    };
  }
}
