import { PrismaService } from '../prisma/prisma.service';
import {
  courseDepartmentScopeWhere,
  departmentScopeWhere,
  resolveUniversityLeaderScope,
  sectionDepartmentScopeWhere,
} from './university-leader-scope.helper';

export async function deanStats(
  prisma: PrismaService,
  tenantId: string,
  userId: string,
  roles: string[],
) {
  const scope = await resolveUniversityLeaderScope(
    prisma,
    tenantId,
    userId,
    roles,
  );
  const courseScope = courseDepartmentScopeWhere(scope);
  const sectionScope = sectionDepartmentScopeWhere(scope);
  const [departments, lecturers, students, courses] = await Promise.all([
    prisma.academic_departments.count({
      where: { tenant_id: tenantId, ...departmentScopeWhere(scope) },
    }),
    prisma.staff.count({
      where: {
        tenant_id: tenantId,
        deleted_at: null,
        employee_type: 'teacher',
        ...(scope.tenantWide
          ? {}
          : { users: { course_sections: { some: sectionScope } } }),
      },
    }),
    prisma.students.count({
      where: {
        tenant_id: tenantId,
        deleted_at: null,
        ...(scope.tenantWide
          ? {}
          : {
              course_enrollments: {
                some: { course_sections: sectionScope },
              },
            }),
      },
    }),
    prisma.university_courses.count({
      where: { tenant_id: tenantId, ...courseScope },
    }),
  ]);
  return { departments, lecturers, students, courses };
}

export async function deanDepartments(
  prisma: PrismaService,
  tenantId: string,
  userId: string,
  roles: string[],
) {
  const scope = await resolveUniversityLeaderScope(
    prisma,
    tenantId,
    userId,
    roles,
  );
  return prisma.academic_departments.findMany({
    where: { tenant_id: tenantId, ...departmentScopeWhere(scope) },
    select: { id: true, name: true, code: true, is_active: true },
    take: 100,
  });
}

export async function deanSections(
  prisma: PrismaService,
  tenantId: string,
  userId: string,
  roles: string[],
) {
  const scope = await resolveUniversityLeaderScope(
    prisma,
    tenantId,
    userId,
    roles,
  );
  return prisma.course_sections.findMany({
    where: { tenant_id: tenantId, ...sectionDepartmentScopeWhere(scope) },
    include: {
      university_courses: { select: { name: true, code: true } },
      users: { select: { email: true } },
    },
    take: 10,
    orderBy: { created_at: 'desc' },
  });
}
