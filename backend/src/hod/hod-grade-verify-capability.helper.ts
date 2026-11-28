import { Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { isImpersonatedRequest } from '../common/request-identity';
import { requireActorId } from '../common/require-actor-id';
import type { RoleCapability } from '../auth/role-grants/first-school-role.catalogue';
import {
  grantSchools,
  schoolCapabilityGrants,
} from '../auth/role-grants/school-capability-grants.helper';

/**
 * Grade verification is a grade review transition. Its authority is the list A
 * approval capability issued as a role grant (OWNER-GRANT-001: "Role names are
 * labels: authority is per catalogued operation, scope and effective dates in
 * each grant"; feature 01 Write scope: "a role label or rank (`teacher`,
 * `hod`, ...) grants none"). A department headship or a `department_delegations`
 * row only narrows WHICH department's grades a holder may verify (feature 13
 * FR-002, FR-004); neither ever grants the right.
 */
export const GRADE_VERIFY_CAPABILITY: RoleCapability = 'BP-GRADE-APPROVE-001';

const logger = new Logger('HodGradeVerifyCapability');

type DenialReason = 'impersonated' | 'no_grant' | 'uncovered_department';

function refusal(reason: DenialReason): DomainException {
  // Rule 8: log the denial as a reason counter only, never a tenant, user,
  // department, grade or grant identifier.
  logger.warn(`hod_grade_verify_denied_total{reason=${reason}}`);
  // INV-AUTHZ-048: the registered refusal code; the body names no role.
  return new DomainException(
    ErrorCode.OPERATION_NOT_PERMITTED,
    'This operation is not permitted.',
  );
}

/**
 * The principal whose grants decide grade verification. An impersonated
 * request is refused: `sub` is the impersonated user, so reading grants by it
 * would lend that user's approval capability to the impersonator.
 */
export function gradeVerifierPrincipalId(req: {
  user?: {
    sub?: string | null;
    actorSub?: string | null;
    impersonationSessionId?: string | null;
  };
}): string {
  if (isImpersonatedRequest(req)) throw refusal('impersonated');
  return requireActorId(req.user?.sub);
}

/**
 * Throw unless the principal holds a CURRENT grant of the verification
 * capability in the leaf school of EVERY target department. A grant in one
 * school never reaches a sibling school, and a department with no school
 * (NULL organization) is never covered.
 */
export async function assertGradeVerifyCapability(
  prisma: PrismaService,
  tenantId: string,
  principalId: string,
  departmentIds: readonly string[],
): Promise<void> {
  const grants = await schoolCapabilityGrants(prisma, {
    tenantId,
    principalId,
    capabilities: [GRADE_VERIFY_CAPABILITY],
  });
  const granted = new Set(grantSchools(grants));
  if (granted.size === 0) throw refusal('no_grant');
  const departments = await prisma.departments.findMany({
    where: { tenant_id: tenantId, id: { in: [...departmentIds] } },
    select: { id: true, organization_id: true },
    take: departmentIds.length,
  });
  const covered = new Set(
    departments
      .filter(
        ({ organization_id }) =>
          organization_id !== null && granted.has(organization_id),
      )
      .map(({ id }) => id),
  );
  if (departmentIds.some((id) => !covered.has(id)))
    throw refusal('uncovered_department');
}
