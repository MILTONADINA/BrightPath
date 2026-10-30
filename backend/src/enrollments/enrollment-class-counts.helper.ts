import type { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { ENROLLED_STATUSES } from '../students/enrollment-status';
import { studentReadRelation } from '../common/student-relation-scope.helper';

/**
 * The school predicate of the route's `readScope` applied to the SECTION's own
 * class, so the capacity lookup is school-scoped in its query rather than
 * relying on a route guard. `{}` (no key: a guardian/self reader) adds no
 * school. A scope that carries any other constraint but no `organization_id`
 * (e.g. a teacher-shaped `AND` fragment) cannot be mirrored on the class, so
 * it matches nothing rather than widening.
 */
function sectionSchoolWhere(
  tenantId: string,
  readScope: Prisma.studentsWhereInput,
): Prisma.class_sectionsWhereInput {
  const school = readScope.organization_id;
  if (school === undefined) {
    if (Object.keys(readScope).length === 0) return {};
    return {
      classes: { is: { tenant_id: tenantId, organization_id: { in: [] } } },
    };
  }
  // `studentReadScopeWhere` only emits `{ in: [...] }`; any other filter shape
  // cannot be mirrored here, so it matches nothing rather than widening.
  const listed = typeof school === 'string' ? [school] : school.in;
  const organizationIds = Array.isArray(listed) ? listed : [];
  return {
    classes: {
      is: { tenant_id: tenantId, organization_id: { in: organizationIds } },
    },
  };
}

/**
 * INV-TENANCY-013: per-section enrolment figures. Every count carries the
 * caller's school through the student relation (`readScope` has no default),
 * and the section's own lookup carries the tenant.
 */
export async function classEnrollmentStats(
  prisma: PrismaService,
  tenantId: string,
  readScope: Prisma.studentsWhereInput,
  classSectionId: string,
) {
  const base = {
    deleted_at: null,
    class_section_id: classSectionId,
    tenant_id: tenantId,
    ...studentReadRelation(tenantId, readScope),
  };
  const countWhere = (
    status?: Prisma.student_enrollmentsWhereInput['status'],
  ) => prisma.student_enrollments.count({ where: { ...base, status } });
  const [total, active, pending, withdrawn] = await Promise.all([
    prisma.student_enrollments.count({ where: base }),
    countWhere({ in: ENROLLED_STATUSES }),
    countWhere('pending'),
    countWhere('withdrawn'),
  ]);
  const classSection = await prisma.class_sections.findFirst({
    where: {
      id: classSectionId,
      tenant_id: tenantId,
      ...sectionSchoolWhere(tenantId, readScope),
    },
    select: { capacity: true },
  });
  return {
    total,
    active,
    pending,
    withdrawn,
    capacity: classSection?.capacity,
  };
}

export function activeEnrollmentCount(
  prisma: PrismaService,
  tenantId: string,
  readScope: Prisma.studentsWhereInput,
  classSectionId: string,
) {
  return prisma.student_enrollments.count({
    where: {
      deleted_at: null,
      class_section_id: classSectionId,
      status: { in: ENROLLED_STATUSES },
      tenant_id: tenantId,
      ...studentReadRelation(tenantId, readScope),
    },
  });
}
