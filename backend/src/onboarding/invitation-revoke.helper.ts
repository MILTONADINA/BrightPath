import { ForbiddenException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  organizationRecordScopeWhere,
  resolveActorRoleRows,
  roleRowsAuthorizingCapabilities,
  scopeFromRoleRows,
  type UserRoleScopeReader,
} from '../common/organization-scope.helper';
import { resolveInviterRoles } from './invitation-role-ceiling';
import { INVITATION_REVOKE_AUTHORIZING_ROLES } from './inviter-authorizing-roles';
import {
  assertMayRevokeInvitation,
  notRevocable,
} from './invitation-revoke.policy';

/** Invitation version = updated_at in epoch milliseconds (CAS token, FR-008). */
export function invitationVersion(updatedAt: Date): string {
  return String(updatedAt.getTime());
}

export interface RevokeActor {
  tenantId: string;
  actorId: string;
}

export interface RevocableInvitation {
  id: string;
  tenant_id: string;
  organization_id: string | null;
  role: string;
  status: string;
  expires_at: Date;
  updated_at: Date;
  invitation_token: string;
}

type RevokeReader = UserRoleScopeReader &
  Pick<Prisma.TransactionClient, 'user_invitations_v2'>;

/**
 * Load the invitation under tenant + the actor's school visibility. Unknown,
 * foreign-tenant and other-school ids answer one 404 shape (Data Ownership:
 * "a cross-tenant or cross-school id answers the same generic result").
 */
export async function loadRevocableInvitation(
  prisma: RevokeReader,
  actor: RevokeActor,
  invitationId: string,
): Promise<RevocableInvitation> {
  const rows = await resolveActorRoleRows(
    prisma,
    actor.tenantId,
    actor.actorId,
  );
  const invitation = await prisma.user_invitations_v2.findFirst({
    where: {
      id: invitationId,
      tenant_id: actor.tenantId,
      ...organizationRecordScopeWhere(
        scopeFromRoleRows(
          roleRowsAuthorizingCapabilities(
            rows,
            INVITATION_REVOKE_AUTHORIZING_ROLES,
          ),
        ),
      ),
    },
    select: {
      id: true,
      tenant_id: true,
      organization_id: true,
      role: true,
      status: true,
      expires_at: true,
      updated_at: true,
      invitation_token: true,
    },
  });
  if (!invitation) {
    throw new DomainException(
      ErrorCode.RESOURCE_NOT_FOUND,
      'Invitation not found',
    );
  }
  return invitation;
}

/**
 * FR-011: re-check the actor's CURRENT authority and delegation ceiling in the
 * invitation's own school, then the class/actor policy (FR-007, FR-012). Every
 * refusal is the same generic NOT_REVOCABLE answer.
 */
export async function assertActorMayRevoke(
  prisma: UserRoleScopeReader,
  actor: RevokeActor,
  invitation: RevocableInvitation,
): Promise<void> {
  let roles: string[];
  try {
    roles = await resolveInviterRoles(
      prisma,
      actor.tenantId,
      actor.actorId,
      invitation.organization_id,
      INVITATION_REVOKE_AUTHORIZING_ROLES,
    );
  } catch (error) {
    if (error instanceof ForbiddenException) throw notRevocable();
    throw error;
  }
  assertMayRevokeInvitation(roles, invitation.role);
}

/**
 * FR-008 compare-and-set: the row flips pending → revoked only if it is still
 * pending, unexpired by DATABASE time, unchanged since `baseVersion`, and still
 * carries the token digest that was read. The accept path claims with the
 * same `status = 'pending'` predicate, so under row locking exactly one of
 * revoke / accept wins and the loser matches zero rows. Returns the new
 * version, or null when the CAS lost.
 */
export async function casRevokeInvitation(
  tx: Prisma.TransactionClient,
  invitation: RevocableInvitation,
  baseVersion: string,
): Promise<string | null> {
  const rows = await tx.$queryRaw<Array<{ version: bigint }>>(Prisma.sql`
    UPDATE public.user_invitations_v2
       SET status = 'revoked', updated_at = clock_timestamp()
     WHERE id = ${invitation.id}::uuid
       AND tenant_id = ${invitation.tenant_id}::uuid
       AND organization_id IS NOT DISTINCT FROM ${invitation.organization_id}::uuid
       AND status = 'pending'
       AND expires_at > now()
       AND invitation_token = ${invitation.invitation_token}
       AND floor(extract(epoch FROM updated_at) * 1000)::bigint = ${baseVersion}::bigint
    RETURNING floor(extract(epoch FROM updated_at) * 1000)::bigint AS version`);
  return rows.length === 1 ? String(rows[0].version) : null;
}

/** True when the invitation is pending but already past expiry (no-op case). */
export function isExpiredInvitation(
  invitation: RevocableInvitation,
  now: Date,
): boolean {
  return (
    invitation.status === 'expired' ||
    (invitation.status === 'pending' && invitation.expires_at <= now)
  );
}
