import { ForbiddenException } from '@nestjs/common';
import { normalizeRole } from '../../auth/app-roles';
import { LEARNER_ROLES } from '../../auth/role-sets';
import { validateParentChildAccess } from '../../common/guards/parent-child.guard';
import {
  resolveActorRoleRows,
  roleRowsAuthorizingCapabilities,
  scopeCoversOrganization,
  scopeFromRoleRowsForCapabilities,
} from '../../common/organization-scope.helper';
import { PrismaService } from '../../prisma/prisma.service';

/**
 * INV-TENANCY-002 (ADR-006 one school per leaf): may this caller act on ONE
 * named learner? The generic shape behind SEC-F8 and its siblings.
 *
 * `validateParentChildAccess`, `ParentChildGuard` and `assertOwnStudentScope`
 * all short-circuit for any staff role, so on their own a TEACHER@school-A
 * reaches every learner in the tenant. Here a staff row (one of `staffRoles`)
 * authorizes only a learner filed in its own school; tenant-wide rows
 * (organization_id NULL) keep tenant-wide reach. A caller whose staff rows do
 * not cover the learner must reach them as themself (STUDENT) or as a live
 * guardian (PARENT); otherwise the call is refused.
 *
 * `routeRoles` is RolesGuard's filtered set (`req.authorizedRoles`): only rows
 * whose role admitted the route count, so an unrelated row cannot donate a
 * school.
 */
export async function assertStudentReachableByActor(
  prisma: PrismaService,
  tenantId: string,
  userId: string,
  studentId: string,
  staffRoles: readonly string[],
  routeRoles?: readonly string[],
): Promise<void> {
  const canonical = (role: string) => normalizeRole(role) ?? role;
  const admitted = new Set((routeRoles ?? []).map(canonical));
  // Only learner rows admitted the route: there is no staff path to scope, so
  // an unrelated (excluded) staff row is never even read.
  if (admitted.size > 0 && [...admitted].every((r) => LEARNER_ROLES.has(r))) {
    await validateParentChildAccess(prisma, userId, studentId, [...admitted], tenantId); // prettier-ignore
    return;
  }
  const allRows = await resolveActorRoleRows(prisma, tenantId, userId);
  // RolesGuard's authorizedRoles are ROUTE role names; keep every row whose
  // role implies one of them (class_teacher is-a teacher), as the list/stats
  // scope paths do. Exact-name matching would drop such rows.
  const rows =
    admitted.size > 0
      ? roleRowsAuthorizingCapabilities(allRows, [...admitted])
      : allRows;
  const staffScope = scopeFromRoleRowsForCapabilities(rows, staffRoles);
  if (staffScope.tenantWide) return;
  if (staffScope.organizationIds.length > 0) {
    const student = await prisma.students.findFirst({
      where: { id: studentId, tenant_id: tenantId },
      select: { organization_id: true },
    });
    if (
      student &&
      scopeCoversOrganization(staffScope, student.organization_id)
    ) {
      return;
    }
  }
  const learnerRoles = [
    ...new Set(
      rows
        .map((row) => canonical(row.role))
        .filter((r) => LEARNER_ROLES.has(r)),
    ),
  ];
  if (learnerRoles.length === 0) {
    throw new ForbiddenException(
      'Your role is not scoped to that school; a role row for one school does not authorize another',
    );
  }
  await validateParentChildAccess(
    prisma,
    userId,
    studentId,
    learnerRoles,
    tenantId,
  );
}
