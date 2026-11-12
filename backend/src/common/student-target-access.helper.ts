import { NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  GUARDIAN_PATH_PROJECTION,
  learnerPathAllowed,
} from '../identity/learner-relationship-path-narrowing.helper';
import {
  type ActorRoleRow,
  roleRowsAuthorizingCapabilities,
  rolesEffectiveInOrganization,
} from './organization-scope.helper';

export interface AuthorizedStudentTarget {
  id: string;
  organizationId: string;
}

function hasEffectiveCapability(
  rows: readonly ActorRoleRow[],
  capabilities: readonly string[],
  organizationId: string,
): boolean {
  return (
    rolesEffectiveInOrganization(
      roleRowsAuthorizingCapabilities(rows, capabilities),
      organizationId,
    ).length > 0
  );
}

/**
 * Resolve a concrete student and prove the route-authorizing role row applies
 * in that student's school. Staff authority is never donated by an unrelated
 * parent/student row; non-staff callers retain exact self/guardian semantics.
 */
export async function authorizeStudentTarget(
  prisma: PrismaService,
  params: {
    tenantId: string;
    actorUserId: string;
    studentId: string;
    authorizedRoleRows: readonly ActorRoleRow[];
    staffCapabilities: readonly string[];
  },
): Promise<AuthorizedStudentTarget> {
  const student = await prisma.students.findFirst({
    where: {
      id: params.studentId,
      tenant_id: params.tenantId,
      deleted_at: null,
    },
    select: { id: true, organization_id: true, profile_id: true },
  });
  if (!student) throw new NotFoundException('Student not found');

  const target = { id: student.id, organizationId: student.organization_id };
  if (
    hasEffectiveCapability(
      params.authorizedRoleRows,
      params.staffCapabilities,
      target.organizationId,
    )
  ) {
    return target;
  }

  if (
    student.profile_id === params.actorUserId &&
    hasEffectiveCapability(
      params.authorizedRoleRows,
      ['student'],
      target.organizationId,
    )
  ) {
    return target;
  }

  if (
    hasEffectiveCapability(
      params.authorizedRoleRows,
      ['parent'],
      target.organizationId,
    )
  ) {
    const guardian = await prisma.guardians.findFirst({
      where: {
        tenant_id: params.tenantId,
        user_id: params.actorUserId,
        student_guardians: {
          some: { tenant_id: params.tenantId, student_id: student.id },
        },
      },
      select: { id: true },
    });
    // FR-012/FR-017/FR-018: identity.relationships ON also requires a live
    // guardian-purpose relationship for this learner in its own school.
    if (
      guardian &&
      (await learnerPathAllowed(
        prisma,
        params.tenantId,
        [target.organizationId],
        params.actorUserId,
        student.id,
        GUARDIAN_PATH_PROJECTION,
      ))
    ) {
      return target;
    }
  }

  // Match a missing/out-of-tenant target so client-supplied ids cannot be used
  // to enumerate another school's students.
  throw new NotFoundException('Student not found');
}
