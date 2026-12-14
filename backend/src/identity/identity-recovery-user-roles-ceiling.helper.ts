import type { Prisma } from '@prisma/client';
import {
  roleRowsAuthorizingCapabilities,
  rolesEffectiveInOrganization,
  scopeCoversOrganization,
} from '../common/organization-scope.helper';
import { assertActorCanMutateRole } from '../auth/role-mutation-policy';
import { ROLE_CONTEXT_MUTATION_AUTHORIZING_ROLES } from '../onboarding/inviter-authorizing-roles';
import type { InvitationIssueContext } from './identity-invitation-issue.helper';

/** A bounded read must prove exhaustion; the extra row is never authority. */
const USER_ROLE_LIMIT = 200;
type Reader = Pick<Prisma.TransactionClient, 'user_roles'>;

async function readRoles(db: Reader, tenantId: string, userId: string) {
  return db.user_roles.findMany({
    where: { tenant_id: tenantId, user_id: userId },
    select: { role: true, organization_id: true },
    orderBy: { id: 'asc' },
    take: USER_ROLE_LIMIT + 1,
  });
}

/**
 * SEC-112 / INV-AUTHZ-154: RolesGuard still honours user_roles independently
 * of the grant store. Account recovery must check that entire authority too.
 * Each row needs the authority required to grant THAT role at THAT scope;
 * a null organization is tenant-root authority, never a convenient school.
 * Errors and exhausted read budgets prove no ceiling and fail closed.
 */
export async function recoveryUserRolesWithinCeiling(
  db: Reader,
  ctx: InvitationIssueContext,
  userId: string,
): Promise<boolean> {
  try {
    const target = await readRoles(db, ctx.tenantId, userId);
    if (target.length > USER_ROLE_LIMIT) return false;
    if (target.length === 0) return true;
    const actor = await readRoles(db, ctx.tenantId, ctx.actorUserId);
    if (actor.length > USER_ROLE_LIMIT) return false;
    const authorizing = roleRowsAuthorizingCapabilities(
      actor,
      ROLE_CONTEXT_MUTATION_AUTHORIZING_ROLES,
    );
    for (const row of target) {
      if (!scopeCoversOrganization(ctx.scope, row.organization_id))
        return false;
      assertActorCanMutateRole(
        rolesEffectiveInOrganization(authorizing, row.organization_id),
        row.role,
      );
    }
    return true;
  } catch {
    return false;
  }
}
