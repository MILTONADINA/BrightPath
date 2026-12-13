import { ForbiddenException, HttpException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { scopeCoversOrganization } from '../common/organization-scope.helper';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  isSchoolRole,
  SCHOOL_ROLES,
} from '../auth/role-grants/first-school-role.catalogue';
import {
  livePlatformRoleGrantRead,
  liveTenantSchoolRoleGrantRead,
  type RoleGrantClient,
} from '../auth/role-grants/role-grant.resolver';
import { grantorAuthorized } from '../auth/role-grants/role-grant-rules.helper';
import { PLATFORM_GRANT_LOCK } from '../auth/role-grants/platform-grant-revoke.helper';
import type { InvitationIssueContext } from './identity-invitation-issue.helper';
import { recoveryUserRolesWithinCeiling } from './identity-recovery-user-roles-ceiling.helper';

/** The tables the target resolution reads; every query carries its predicates. */
export type RecoveryAssistReader = RoleGrantClient &
  Pick<Prisma.TransactionClient, 'profiles' | 'user_roles'>;

const refused = () => new ForbiddenException('This action is not permitted.');

/**
 * One answer for an unknown id, an id of another tenant and an id outside the
 * actor's schools, so the status and body are no oracle for either (INV-AUTHZ-154).
 */
export const recoveryTargetNotFound = () =>
  new DomainException(ErrorCode.RESOURCE_NOT_FOUND, 'User not found.');

export interface RecoveryAssistTarget {
  userId: string;
  /** A school of the actor's scope where the target holds a live grant. */
  organizationId: string;
}

/**
 * INV-AUTHZ-154: resolve the account a staff member may help recover.
 * Order: (1) the account must be a profile of the actor's tenant AND hold a
 * live school grant at a leaf inside the actor's school scope, else the one
 * 404 (Prisma bypasses RLS: both predicates are explicit); (2) never the actor
 * themself; (3) the actor must be an authorized grantor of EVERY live grant the
 * account holds, at any school, and EVERY live user_roles row (including
 * tenant-root rows), and the account must hold no platform grant:
 * an account above the actor's ceiling is refused, and an incomplete read
 * refuses rather than decides from a partial answer.
 */
export async function resolveRecoveryAssistTarget(
  db: RecoveryAssistReader,
  ctx: InvitationIssueContext,
  userId: string,
): Promise<RecoveryAssistTarget> {
  const member = await db.profiles.findFirst({
    where: { id: userId, tenant_id: ctx.tenantId },
    select: { id: true },
  });
  if (!member) throw recoveryTargetNotFound();
  const held = await liveTenantSchoolRoleGrantRead(db, {
    tenantId: ctx.tenantId,
    principalId: userId,
    roles: SCHOOL_ROLES,
    now: ctx.now,
  });
  const inScope = held.rows.find((g) =>
    scopeCoversOrganization(ctx.scope, g.organization_id),
  );
  if (!inScope?.organization_id) throw recoveryTargetNotFound();
  if (userId === ctx.actorUserId) throw refused();
  if (!held.complete) throw refused();
  const platform = await livePlatformRoleGrantRead(db, {
    principalId: userId,
    now: ctx.now,
  });
  if (!platform.complete || platform.rows.length > 0) throw refused();
  for (const grant of held.rows) {
    if (!isSchoolRole(grant.role) || !grant.organization_id) throw refused();
    const grantor = await grantorAuthorized(db, {
      actorId: ctx.actorUserId,
      role: grant.role,
      tenantId: ctx.tenantId,
      organizationId: grant.organization_id,
      sessionTenantId: ctx.tenantId,
      now: ctx.now,
    });
    if (!grantor) throw refused();
  }
  if (!(await recoveryUserRolesWithinCeiling(db, ctx, userId))) throw refused();
  return { userId, organizationId: inScope.organization_id };
}

/** The issuing transaction's client: the target reads plus the lock statement. */
export type RecoveryAssistTx = RecoveryAssistReader &
  Pick<Prisma.TransactionClient, '$executeRaw'>;

/**
 * INV-AUTHZ-154 (SEC-107): resolve the target again INSIDE the issuing
 * transaction, after the per-account ceremony lock and under a SHARED
 * platform-grant lock. Every platform grant write holds that lock
 * exclusively, so a promotion committed before this point is seen here and
 * none can commit between this check and the link row. The authorization
 * clock is read AFTER the lock (never earlier than the request's own), so a
 * grant that took effect after the request started is live here. A refusal is
 * RETURNED, not thrown: the link store turns any throw into "unavailable",
 * which would replace the one 404 and the 403 (and their denial fact) with a
 * 503.
 */
export async function recheckRecoveryAssistTarget(
  tx: RecoveryAssistTx,
  ctx: InvitationIssueContext,
  userId: string,
  clock: () => number = Date.now,
): Promise<RecoveryAssistTarget | HttpException> {
  await tx.$executeRaw(
    Prisma.sql`SELECT pg_advisory_xact_lock_shared(hashtextextended(${PLATFORM_GRANT_LOCK}, 0))`,
  );
  const now = new Date(Math.max(ctx.now.getTime(), clock()));
  try {
    return await resolveRecoveryAssistTarget(tx, { ...ctx, now }, userId);
  } catch (error) {
    if (error instanceof HttpException) return error;
    throw error;
  }
}
