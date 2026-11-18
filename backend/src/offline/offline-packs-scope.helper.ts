import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { PrismaService } from '../prisma/prisma.service';
import type { OfflinePackView } from './offline-packs-view.helper';
import type { OfflineRecoveryIssuanceContext } from './offline-recovery-issuance.helper';

/**
 * Scope helpers for offline-packs.service.ts (feature 28 FR-001 / FR-003),
 * extracted so the service stays under its line cap.
 */

/** Hard bound on one pack list read (list endpoints are at most 100). */
export const OFFLINE_PACK_LIST_LIMIT = 100;

/**
 * The ADR-006 leaf school a new pack is issued for. A client `school_id` is
 * accepted only when it names a leaf organization the actor is admitted in;
 * with no `school_id`, an actor admitted in exactly one school issues for
 * that school. Anything else is refused: a pack is never issued tenant-wide
 * (a NULL organization_id is never a wildcard).
 */
export function resolveOfflinePackOrganization(
  context: OfflineRecoveryIssuanceContext,
  requestedSchoolId: string | null | undefined,
): string {
  if (requestedSchoolId) {
    if (context.organizationIds.includes(requestedSchoolId)) {
      return requestedSchoolId;
    }
  } else if (context.organizationIds.length === 1) {
    return context.organizationIds[0];
  }
  throw new DomainException(
    ErrorCode.VALIDATION_FIELD_INVALID,
    'school_id must name one school you can issue offline packs for',
  );
}

/**
 * Attach course/department names via one batch lookup each. Courses carry
 * only a tenant scope (no school column); departments also carry the
 * explicit school predicate of the packs being listed.
 */
export async function attachOfflinePackRelations(
  prisma: Pick<PrismaService, 'courses' | 'departments'>,
  tenantId: string,
  organizationIds: readonly string[],
  views: OfflinePackView[],
): Promise<void> {
  const courseIds = [
    ...new Set(views.map((v) => v.course_id).filter((v): v is string => !!v)),
  ];
  const deptIds = [
    ...new Set(
      views.map((v) => v.department_id).filter((v): v is string => !!v),
    ),
  ];
  const [courses, departments] = await Promise.all([
    courseIds.length
      ? prisma.courses.findMany({
          // prisma-scan-allow-unbounded: bounded by the in:courseIds set.
          where: { tenant_id: tenantId, id: { in: courseIds } },
          select: { id: true, course_name: true },
        })
      : Promise.resolve([]),
    deptIds.length
      ? prisma.departments.findMany({
          // prisma-scan-allow-unbounded: bounded by the in:deptIds set.
          where: {
            tenant_id: tenantId,
            organization_id: { in: [...organizationIds] },
            id: { in: deptIds },
          },
          select: { id: true, name: true },
        })
      : Promise.resolve([]),
  ]);
  const courseName = new Map(courses.map((c) => [c.id, c.course_name]));
  const deptName = new Map(departments.map((d) => [d.id, d.name]));
  for (const v of views) {
    const cn = v.course_id ? courseName.get(v.course_id) : undefined;
    const dn = v.department_id ? deptName.get(v.department_id) : undefined;
    v.courses = cn ? { name: cn } : null;
    v.departments = dn ? { name: dn } : null;
  }
}
