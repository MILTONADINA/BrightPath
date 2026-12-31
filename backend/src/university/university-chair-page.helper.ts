import { PrismaService } from '../prisma/prisma.service';
import { UniversityPageQueryDto } from './dto/university-page.dto';
import {
  courseDepartmentScopeWhere,
  resolveUniversityLeaderScope,
  sectionDepartmentScopeWhere,
} from './university-leader-scope.helper';
import { countPublishedCourses } from './university-course-count.helper';

function pageInfo<T extends { id: string }>(
  rows: T[],
  limit: number,
  total: number,
) {
  const hasMore = rows.length > limit;
  const items = rows.slice(0, limit);
  return {
    items,
    pageInfo: {
      hasMore,
      nextCursor: hasMore ? (items.at(-1)?.id ?? null) : null,
      total,
    },
  };
}

export async function chairCoursesPage(
  prisma: PrismaService,
  tenantId: string,
  userId: string,
  roles: string[],
  query: UniversityPageQueryDto,
) {
  const scope = await resolveUniversityLeaderScope(
    prisma,
    tenantId,
    userId,
    roles,
  );
  const limit = query.limit ?? 100;
  const where = {
    tenant_id: tenantId,
    retired_at: null,
    ...courseDepartmentScopeWhere(scope),
    ...(query.cursor && { id: { gt: query.cursor } }),
  };
  const [rows, total] = await Promise.all([
    prisma.university_courses.findMany({
      where,
      orderBy: { id: 'asc' },
      take: limit + 1,
      select: {
        id: true,
        code: true,
        name: true,
        credits: true,
        is_active: true,
        course_sections: {
          select: {
            id: true,
            section_number: true,
            status: true,
            current_enrollment: true,
            max_enrollment: true,
            instructor_id: true,
          },
        },
      },
    }),
    countPublishedCourses(
      prisma,
      tenantId,
      scope.tenantWide ? {} : { departmentIds: scope.departmentIds },
    ),
  ]);
  return pageInfo(rows, limit, total);
}

export async function chairStaffPage(
  prisma: PrismaService,
  tenantId: string,
  userId: string,
  roles: string[],
  query: UniversityPageQueryDto,
) {
  const scope = await resolveUniversityLeaderScope(
    prisma,
    tenantId,
    userId,
    roles,
  );
  const limit = query.limit ?? 100;
  const scopeWhere = scope.tenantWide
    ? {}
    : {
        users: {
          course_sections: { some: sectionDepartmentScopeWhere(scope) },
        },
      };
  const baseWhere = { tenant_id: tenantId, deleted_at: null, ...scopeWhere };
  const [rows, total] = await Promise.all([
    prisma.staff.findMany({
      where: {
        ...baseWhere,
        ...(query.cursor && { id: { gt: query.cursor } }),
      },
      orderBy: { id: 'asc' },
      take: limit + 1,
      select: { id: true, user_id: true, users: { select: { email: true } } },
    }),
    prisma.staff.count({ where: baseWhere }),
  ]);
  return pageInfo(rows, limit, total);
}
