import { ForbiddenException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { normalizeRole } from '../auth/app-roles';
import {
  requiredOrganizationRecordScopeWhere,
  resolveActorRoleRows,
  roleRowsAuthorizingCapabilities,
  scopeFromRoleRows,
} from '../common/organization-scope.helper';
import { PrismaService } from '../prisma/prisma.service';
import { ASSIGNMENT_STAFF_CAPABILITY_ROLES } from './assignment-organization-scope.helper';

export const OWN_SUBMISSIONS_ONLY = 'You can only read your own submissions';
export const SUBMISSIONS_OUT_OF_SCOPE =
  'Submissions of this learner are outside your scope';

export interface StudentSubmissionsRead {
  /** The caller's own learner record, when the caller is a learner. */
  callerStudentId: string | null;
  /** Tenant, the learner's school and the learner id in one predicate. */
  where: Prisma.assignment_submissionsWhereInput;
}

function learnerSubmissionsWhere(
  tenantId: string,
  studentId: string,
  organizationId: string,
): Prisma.assignment_submissionsWhereInput {
  return {
    tenant_id: tenantId,
    student_id: studentId,
    students: { is: { tenant_id: tenantId, organization_id: organizationId } },
  };
}

/**
 * INV-TENANCY-013 — GET /assignments/submissions/student/:studentId.
 *
 * A learner reads only their own submissions: any other id (a peer, a
 * sibling-school or foreign-tenant learner, a missing id) and a learner-only
 * caller without a learner record get one 403. A staff caller reads only a
 * learner of a school its route-authorizing staff role rows cover, resolved by
 * one predicate carrying tenant, school scope and id; every other id gets one
 * 403 whether or not it exists. The returned predicate pins the submission
 * read to the same tenant, learner and school. Per-row teaching authorization
 * still applies afterwards (filterSubmissionRowsForCaller).
 */
export async function resolveStudentSubmissionsRead(
  prisma: PrismaService,
  tenantId: string,
  userId: string,
  roles: readonly string[],
  studentId: string,
): Promise<StudentSubmissionsRead> {
  const own = await prisma.students.findFirst({
    where: { profile_id: userId, tenant_id: tenantId, deleted_at: null },
    select: { id: true, organization_id: true },
  });
  if (own) {
    if (own.id !== studentId)
      throw new ForbiddenException(OWN_SUBMISSIONS_ONLY);
    return {
      callerStudentId: own.id,
      where: learnerSubmissionsWhere(tenantId, own.id, own.organization_id),
    };
  }
  const requested = new Set(roles.map((role) => normalizeRole(role)));
  const staffRows = roleRowsAuthorizingCapabilities(
    await resolveActorRoleRows(prisma, tenantId, userId),
    ASSIGNMENT_STAFF_CAPABILITY_ROLES,
  ).filter(
    (row) => requested.size === 0 || requested.has(normalizeRole(row.role)),
  );
  if (!staffRows.length) throw new ForbiddenException(OWN_SUBMISSIONS_ONLY);
  const target = await prisma.students.findFirst({
    where: {
      id: studentId,
      tenant_id: tenantId,
      deleted_at: null,
      ...requiredOrganizationRecordScopeWhere(scopeFromRoleRows(staffRows)),
    },
    select: { id: true, organization_id: true },
  });
  if (!target) throw new ForbiddenException(SUBMISSIONS_OUT_OF_SCOPE);
  return {
    callerStudentId: null,
    where: learnerSubmissionsWhere(tenantId, target.id, target.organization_id),
  };
}
