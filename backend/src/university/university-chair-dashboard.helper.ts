import { PrismaService } from '../prisma/prisma.service';
import { countPublishedCourses } from './university-course-count.helper';
import {
  courseDepartmentScopeWhere,
  resolveUniversityLeaderScope,
  sectionDepartmentScopeWhere,
} from './university-leader-scope.helper';

async function chairScope(
  prisma: PrismaService,
  tenantId: string,
  userId: string,
  roles: string[],
) {
  return resolveUniversityLeaderScope(prisma, tenantId, userId, roles);
}

export async function chairStats(
  prisma: PrismaService,
  tenantId: string,
  userId: string,
  roles: string[],
) {
  const scope = await chairScope(prisma, tenantId, userId, roles);
  const sectionScope = sectionDepartmentScopeWhere(scope);
  const [courses, sections, staff, students] = await Promise.all([
    countPublishedCourses(
      prisma,
      tenantId,
      scope.tenantWide ? {} : { departmentIds: scope.departmentIds },
    ),
    prisma.course_sections.count({
      where: { tenant_id: tenantId, ...sectionScope },
    }),
    prisma.staff.count({
      where: {
        tenant_id: tenantId,
        deleted_at: null,
        ...(scope.tenantWide
          ? {}
          : { users: { course_sections: { some: sectionScope } } }),
      },
    }),
    prisma.students.count({
      where: {
        tenant_id: tenantId,
        deleted_at: null,
        current_status: 'active',
        ...(scope.tenantWide
          ? {}
          : {
              course_enrollments: {
                some: { course_sections: sectionScope },
              },
            }),
      },
    }),
  ]);
  return { courses, sections, staff, students };
}

export async function chairCourses(
  prisma: PrismaService,
  tenantId: string,
  userId: string,
  roles: string[],
) {
  const scope = await chairScope(prisma, tenantId, userId, roles);
  return prisma.university_courses.findMany({
    where: {
      tenant_id: tenantId,
      retired_at: null,
      ...courseDepartmentScopeWhere(scope),
    },
    orderBy: { code: 'asc' },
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
    take: 100,
  });
}

export async function chairStaff(
  prisma: PrismaService,
  tenantId: string,
  userId: string,
  roles: string[],
) {
  const scope = await chairScope(prisma, tenantId, userId, roles);
  return prisma.staff.findMany({
    where: {
      tenant_id: tenantId,
      deleted_at: null,
      ...(scope.tenantWide
        ? {}
        : {
            users: {
              course_sections: {
                some: sectionDepartmentScopeWhere(scope),
              },
            },
          }),
    },
    select: { id: true, user_id: true, users: { select: { email: true } } },
    take: 100,
  });
}
