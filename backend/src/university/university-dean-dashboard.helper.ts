import { findSemester, institutionCalendar } from './school-semester.helper';
import { PrismaService } from '../prisma/prisma.service';
import type { ActorRoleRow } from '../common/organization-scope.helper';
import {
  departmentScopeWhere,
  resolveUniversityLeaderScope,
  sectionDepartmentScopeWhere,
  type UniversityLeaderScope,
} from './university-leader-scope.helper';
import { countPublishedCourses } from './university-course-count.helper';

/**
 * Names the scope the dean figures were actually measured over.
 *
 * The portal used to print the literal string "Faculty of Science & Technology"
 * as the subtitle of this dashboard, so every OTHER dean read a stranger's
 * faculty name over their own numbers — a mislabelled figure is a wrong figure.
 * The label therefore has to come from the SAME resolved scope the counts use;
 * `null` means "no narrower scope than the tenant" (admin/VC/registrar), which
 * the caller renders as institution-wide copy rather than inventing a faculty.
 */
async function deanScopeLabel(
  prisma: PrismaService,
  tenantId: string,
  scope: UniversityLeaderScope,
): Promise<string | null> {
  if (scope.tenantWide) return null;
  if (scope.facultyIds.length) {
    // tenant_id is repeated even though the ids came from a tenant-scoped read:
    // Prisma runs as service_role and BYPASSES RLS, so this WHERE is the only
    // isolation layer on this path.
    const faculties = await prisma.faculties.findMany({
      where: { tenant_id: tenantId, id: { in: scope.facultyIds } },
      select: { faculty_name: true },
      // INV-TRUTH-004: this lookup supplies every authoritative label for the
      // already-complete scope id set. A fixed cap made the joined label look
      // complete while silently dropping faculties beyond row 100.
      take: scope.facultyIds.length,
    });
    const names = faculties
      .map((faculty) => faculty.faculty_name)
      .filter((name): name is string => Boolean(name));
    if (names.length) return names.join(', ');
  }
  if (scope.departmentIds.length) {
    const departments = await prisma.academic_departments.findMany({
      where: { tenant_id: tenantId, id: { in: scope.departmentIds } },
      select: { name: true },
      // INV-TRUTH-004: the IN-list is the true bound; a smaller fixed take
      // would turn the final scope label into an undetectably partial result.
      take: scope.departmentIds.length,
    });
    const names = departments
      .map((department) => department.name)
      .filter((name): name is string => Boolean(name));
    if (names.length) return names.join(', ');
  }
  return null;
}

export async function deanStats(
  prisma: PrismaService,
  tenantId: string,
  userId: string,
  roles: readonly string[] | readonly ActorRoleRow[],
) {
  const scope = await resolveUniversityLeaderScope(
    prisma,
    tenantId,
    userId,
    roles,
  );
  const sectionScope = sectionDepartmentScopeWhere(scope);
  const [departments, lecturers, students, courses, programs, scopeLabel] =
    await Promise.all([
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
      countPublishedCourses(
        prisma,
        tenantId,
        scope.tenantWide ? {} : { departmentIds: scope.departmentIds },
      ),
      // "Programs" was a hard-coded literal 0 in the portal, sitting in the same
      // grid as four measured figures. academic_programs is a live table (baseline
      // migration :383, RLS policies in applied-ddl), so the 0 was never a schema
      // gap — it was a fabricated figure. Count it under the SAME leader scope the
      // other four use, so it can never claim a wider reach than its neighbours.
      prisma.academic_programs.count({
        where: {
          tenant_id: tenantId,
          is_active: true,
          ...(scope.tenantWide
            ? {}
            : { department_id: { in: scope.departmentIds } }),
        },
      }),
      deanScopeLabel(prisma, tenantId, scope),
    ]);
  return { departments, lecturers, students, courses, programs, scopeLabel };
}

export async function deanDepartments(
  prisma: PrismaService,
  tenantId: string,
  userId: string,
  roles: readonly string[] | readonly ActorRoleRow[],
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
  roles: readonly string[] | readonly ActorRoleRow[],
) {
  const scope = await resolveUniversityLeaderScope(
    prisma,
    tenantId,
    userId,
    roles,
  );
  const currentYear = await prisma.academic_years.findFirst({
    where: { tenant_id: tenantId, is_current: true },
    select: { id: true, name: true },
  });
  if (!currentYear) return { items: [], total: 0, period: null };

  const schools = new Set(
    roles.flatMap((role) =>
      typeof role === 'string' ? [] : (role.organization_id ?? []),
    ),
  );
  const [school] = schools;
  if (!scope.tenantWide && schools.size !== 1)
    return { items: [], total: 0, period: null };
  const currentSemester = await findSemester(
    prisma,
    tenantId,
    scope.tenantWide ? institutionCalendar : school,
    { academic_year_id: currentYear.id, is_current: true },
  );
  if (!currentSemester) return { items: [], total: 0, period: null };

  const semesterValues = [
    currentSemester.semester_name,
    String(currentSemester.semester_number),
  ];
  const where = {
    tenant_id: tenantId,
    academic_year_id: currentYear.id,
    semester: { in: semesterValues },
    status: { in: ['open', 'active'] },
    ...sectionDepartmentScopeWhere(scope),
  };
  const [items, total] = await Promise.all([
    prisma.course_sections.findMany({
      where,
      include: {
        university_courses: { select: { name: true, code: true } },
        users: { select: { email: true } },
      },
      take: 10,
      orderBy: { created_at: 'desc' },
    }),
    prisma.course_sections.count({ where }),
  ]);
  return {
    items,
    total,
    period: {
      academicYearId: currentYear.id,
      academicYearName: currentYear.name,
      semesterName: currentSemester.semester_name,
      semesterNumber: currentSemester.semester_number,
    },
  };
}
