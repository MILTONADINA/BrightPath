import { APP_ROLES, normalizeRole } from '../../auth/app-roles';
import { withoutUnprovenPlatformLabels } from '../../auth/platform-operator-authority.helper';
import type { RoleGrantClient } from '../../auth/role-grants/role-grant.resolver';
import { rolesGrantedCustodyCapability } from '../capabilities/session-custody.capabilities';
import { DomainException } from '../errors/domain.exception';
import { ErrorCode } from '../errors/error-codes';
import type { PrismaService } from '../../prisma/prisma.service';

const UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/**
 * BPA-SESSION-CUSTODY - live operator authority recheck (spec Failure Modes:
 * "Revoked operator mid-run: live authority recheck at each step; the run
 * stops at the next boundary; already-written rows stay").
 *
 * Reads the operator's tenant-global role rows at every step boundary (never a
 * cached claim; ADR-005 item 7) and admits only a role the deny-by-default
 * capability table grants. Platform authority is tenant-global: a row scoped
 * to a tenant or school never qualifies. The thrown error names the step and
 * capability only, never the operator or a role list.
 */
export async function assertCustodyOperator(
  prisma: Pick<PrismaService, 'user_roles'> & RoleGrantClient,
  operatorId: string,
  capability: string,
  step: string,
): Promise<void> {
  if (!UUID.test(operatorId)) {
    throw new DomainException(
      ErrorCode.CUSTODY_INPUT_INVALID,
      'Operator id must be a UUID',
      { step },
    );
  }
  const granted = rolesGrantedCustodyCapability(capability);
  const rows = await prisma.user_roles.findMany({
    where: { user_id: operatorId, tenant_id: null, organization_id: null },
    select: { role: true },
    take: 50,
  });
  // INV-AUTHZ-350: the platform label needs a live operator grant.
  const proven = await withoutUnprovenPlatformLabels(prisma, operatorId, rows);
  const allowed = proven.some((r) => {
    const role = normalizeRole(r.role);
    return role !== null && granted.includes(role);
  });
  if (!allowed) {
    throw new DomainException(
      ErrorCode.CUSTODY_OPERATOR_UNAUTHORIZED,
      'Operator authority is absent or was revoked; the run stopped at this step boundary',
      { step, capability },
    );
  }
}

/** The role every custody capability requires today (documentation aid). */
export const CUSTODY_OPERATOR_ROLE = APP_ROLES.PLATFORM_ADMIN;
