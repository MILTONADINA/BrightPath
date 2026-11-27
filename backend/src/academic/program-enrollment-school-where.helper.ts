import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';

/** A tenant has far fewer schools than this; the bound satisfies INV-TRUTH-004. */
const TENANT_SCHOOL_LIMIT = 5000;

/**
 * Same-school predicate for a program enrollment: the student and the program
 * must belong to one and the same school, and that school must be in the
 * caller's scope. Prisma cannot compare two relation columns, so the equality
 * is expressed as one `{student school = s, program school = s}` branch per
 * school. Living inside `where`, it bounds `findMany` and `count()` alike, so
 * pages are full and `meta.total` never counts another school's rows.
 */
export async function programEnrollmentSchoolWhere(
  prisma: PrismaService,
  tenantId: string,
  scope: ActorOrganizationScope,
): Promise<Prisma.student_program_enrollmentsWhereInput> {
  const schoolIds = scope.tenantWide
    ? (
        await prisma.organizations.findMany({
          where: { tenant_id: tenantId },
          select: { id: true },
          orderBy: { id: 'asc' },
          take: TENANT_SCHOOL_LIMIT,
        })
      ).map((o) => o.id)
    : scope.organizationIds;
  return {
    OR: schoolIds.map((organization_id) => ({
      students: { organization_id },
      programs: { organization_id },
    })),
  };
}
