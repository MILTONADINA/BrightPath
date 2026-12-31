import { liveStaffWhere } from '../teacher/teaching-assignee.helper';
import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PaginationQueryDto } from '../common/dto/pagination.dto';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { PrismaService } from '../prisma/prisma.service';
import { TimetableTeacherOptionsQueryDto } from './dto/timetable-options-query.dto';
import {
  MISSING_TIMETABLE_ACTOR,
  classSectionOrganizationWhere,
  resolveTimetableOrganizationScope,
  subjectOrganizationWhere,
} from './timetable-organization-scope.helper';
import { TIMETABLE_WRITE_ROLES } from './timetable-policy.roles';

function page<T extends { id: string }>(
  rows: T[],
  limit: number,
  total: number,
) {
  const hasMore = rows.length > limit;
  const data = rows.slice(0, limit);
  return {
    data,
    meta: {
      total,
      limit,
      hasMore,
      nextCursor: hasMore ? (data.at(-1)?.id ?? null) : null,
    },
  };
}

@Injectable()
export class TimetableOptionsService {
  constructor(private readonly prisma: PrismaService) {}

  async classes(
    tenantId: string,
    query: PaginationQueryDto,
    actorUserId = MISSING_TIMETABLE_ACTOR,
    grantScope?: ActorOrganizationScope,
  ) {
    const scope =
      grantScope ??
      (await resolveTimetableOrganizationScope(
        this.prisma,
        tenantId,
        actorUserId,
        TIMETABLE_WRITE_ROLES,
      ));
    const limit = Math.min(Math.max(query.limit ?? 100, 1), 100);
    const baseWhere: Prisma.class_sectionsWhereInput = {
      tenant_id: tenantId,
      is_active: true,
      ...classSectionOrganizationWhere(scope),
    };
    const where = {
      ...baseWhere,
      ...(query.after ? { id: { gt: query.after } } : {}),
    };
    const [rows, total] = await Promise.all([
      this.prisma.class_sections.findMany({
        where,
        orderBy: { id: 'asc' },
        take: limit + 1,
        select: {
          id: true,
          name: true,
          class_id: true,
          grade_level_id: true,
          academic_year_id: true,
          classes: { select: { name: true } },
          grade_levels: { select: { name: true } },
        },
      }),
      this.prisma.class_sections.count({ where: baseWhere }),
    ]);
    return page(rows, limit, total);
  }

  async subjects(
    tenantId: string,
    query: PaginationQueryDto,
    actorUserId = MISSING_TIMETABLE_ACTOR,
    grantScope?: ActorOrganizationScope,
  ) {
    const scope =
      grantScope ??
      (await resolveTimetableOrganizationScope(
        this.prisma,
        tenantId,
        actorUserId,
        TIMETABLE_WRITE_ROLES,
      ));
    const limit = Math.min(Math.max(query.limit ?? 100, 1), 100);
    const baseWhere: Prisma.subjectsWhereInput = {
      tenant_id: tenantId,
      ...subjectOrganizationWhere(scope),
    };
    const where = {
      ...baseWhere,
      ...(query.after ? { id: { gt: query.after } } : {}),
    };
    const [rows, total] = await Promise.all([
      this.prisma.subjects.findMany({
        where,
        orderBy: { id: 'asc' },
        take: limit + 1,
        select: { id: true, name: true, code: true },
      }),
      this.prisma.subjects.count({ where: baseWhere }),
    ]);
    return page(rows, limit, total);
  }

  async teachers(
    tenantId: string,
    query: TimetableTeacherOptionsQueryDto,
    actorUserId = MISSING_TIMETABLE_ACTOR,
    grantScope?: ActorOrganizationScope,
  ) {
    const scope =
      grantScope ??
      (await resolveTimetableOrganizationScope(
        this.prisma,
        tenantId,
        actorUserId,
        TIMETABLE_WRITE_ROLES,
      ));
    const limit = Math.min(Math.max(query.limit ?? 100, 1), 100);
    const search = query.search?.trim();
    // FR-001: a slot names a staff record, and only a live one.
    const live = await liveStaffWhere(this.prisma, tenantId);
    const baseWhere: Prisma.staffWhereInput = {
      tenant_id: tenantId,
      ...live,
      ...(scope.tenantWide
        ? {}
        : { organization_id: { in: scope.organizationIds } }),
      users: { subject_assignments: { some: { tenant_id: tenantId } } },
      ...(search
        ? {
            OR: [
              {
                staff_number: {
                  contains: search,
                  mode: 'insensitive' as const,
                },
              },
              {
                profiles: {
                  full_name: {
                    contains: search,
                    mode: 'insensitive' as const,
                  },
                },
              },
            ],
          }
        : {}),
    };
    const where = {
      ...baseWhere,
      ...(query.after ? { id: { gt: query.after } } : {}),
    };
    const [rows, total] = await Promise.all([
      this.prisma.staff.findMany({
        where,
        orderBy: { id: 'asc' },
        take: limit + 1,
        select: {
          id: true,
          user_id: true,
          profiles: { select: { full_name: true } },
        },
      }),
      this.prisma.staff.count({ where: baseWhere }),
    ]);
    return page(rows, limit, total);
  }
}
