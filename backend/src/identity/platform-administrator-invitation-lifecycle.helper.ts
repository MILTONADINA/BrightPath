import { ErrorCode } from '../common/errors/error-codes';
import { DomainException } from '../common/errors/domain.exception';
import { refuse } from '../auth/role-grants/role-grant-rules.helper';
import { livePlatformRoleGrants } from '../auth/role-grants/role-grant.resolver';
import type {
  InvitationIssueContext,
  InvitationIssueDeps,
} from './identity-invitation-issue.helper';
import { revokeIdentityInvitation } from './identity-invitation-revoke.helper';
import { reissueIdentityInvitation } from './identity-invitation-reissue.helper';
import {
  assertTenantTakesAdministrator,
  PLATFORM_INVITED_CEILING_REF,
  withPlatformRefusalAudit,
  type PlatformInvitationActor,
} from './platform-administrator-invitation.helper';
import type {
  IdentityInvitationIssuedDto,
  IdentityInvitationIssuedWithLinkDto,
  IdentityInvitationReissueDto,
  IdentityInvitationRevokeDto,
} from './dto/identity-invitation.dto';

/**
 * INV-AUTHZ-352 (feature 96 FR-007, FR-009, FR-013): the platform operator
 * revokes and re-issues an administrator invitation of one named tenant.
 * Authority is the live platform grant, never a label. The write itself is the
 * existing compare-and-set revoke and revoke-plus-issue; this file only decides
 * who may reach it and for which row.
 */
async function operatorContext(
  deps: InvitationIssueDeps,
  actor: PlatformInvitationActor,
  tenantId: string,
  invitationId: string,
  now: Date,
): Promise<InvitationIssueContext> {
  if (actor.impersonated)
    refuse(ErrorCode.ACCESS_GRANT_SELF_ESCALATION, 'Not while impersonating');
  if (!actor.aal2)
    refuse(ErrorCode.AUTH_MFA_REQUIRED, 'A verified second factor is required');
  const own = await livePlatformRoleGrants(deps.prisma, {
    principalId: actor.principalId,
    now,
  });
  if (own.length === 0)
    refuse(ErrorCode.ACCESS_AUTHORITY_DENIED, 'Not permitted');
  // The named tenant and the administrator ceiling: anything else is not found.
  const row = await deps.prisma.identity_invitations.findFirst({
    where: {
      id: invitationId,
      tenant_id: tenantId,
      capability_ceiling_ref: PLATFORM_INVITED_CEILING_REF,
    },
    select: { organization_id: true },
  });
  if (!row) {
    throw new DomainException(
      ErrorCode.RESOURCE_NOT_FOUND,
      'Invitation not found.',
    );
  }
  return {
    tenantId,
    actorUserId: actor.principalId,
    // The invitation's own school only; never tenant-wide.
    scope: { tenantWide: false, organizationIds: [row.organization_id] },
    now,
  };
}

/** Revocation only narrows, so it stays open for a restricted tenant. */
export function revokePlatformAdministratorInvitation(
  deps: InvitationIssueDeps,
  actor: PlatformInvitationActor,
  tenantId: string,
  invitationId: string,
  body: IdentityInvitationRevokeDto,
  now: Date = new Date(),
): Promise<IdentityInvitationIssuedDto> {
  return withPlatformRefusalAudit(deps.prisma, actor, async () => {
    const ctx = await operatorContext(deps, actor, tenantId, invitationId, now);
    return revokeIdentityInvitation(
      deps.prisma,
      ctx,
      invitationId,
      body,
      deps.ports,
    );
  });
}

/** A re-issue is a new invitation, so the issue path's tenant checks apply. */
export function reissuePlatformAdministratorInvitation(
  deps: InvitationIssueDeps,
  actor: PlatformInvitationActor,
  tenantId: string,
  invitationId: string,
  body: IdentityInvitationReissueDto,
  now: Date = new Date(),
): Promise<IdentityInvitationIssuedWithLinkDto> {
  return withPlatformRefusalAudit(deps.prisma, actor, async () => {
    const ctx = await operatorContext(deps, actor, tenantId, invitationId, now);
    await assertTenantTakesAdministrator(
      deps.prisma,
      tenantId,
      ctx.scope.organizationIds[0],
      now,
    );
    return reissueIdentityInvitation(
      {
        prisma: deps.prisma,
        ports: deps.ports,
        linkOrigin: deps.linkOrigin ?? null,
        // An administrator invitation is never a guardian one.
        authorizeGuardian: () =>
          refuse(ErrorCode.ACCESS_AUTHORITY_DENIED, 'Not permitted'),
      },
      ctx,
      invitationId,
      body,
    );
  });
}
