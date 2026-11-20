import { ErrorCode } from '../common/errors/error-codes';
import { DomainException } from '../common/errors/domain.exception';
import type { PrismaService } from '../prisma/prisma.service';
import {
  assertLeafSchool,
  refuse,
} from '../auth/role-grants/role-grant-rules.helper';
import {
  isLiveOperatorProfile,
  livePlatformRoleGrants,
} from '../auth/role-grants/role-grant.resolver';
import { tenantLifecycleFromRow } from '../auth/tenant-active.guard';
import {
  evaluateLifecycleBoundary,
  loadLifecycleBoundaryState,
} from '../tenancy-lifecycle/lifecycle-boundary.helper';
import { digestInvitationContact } from './identity-invitation-token.helper';
import { issueIdentityInvitation } from './identity-invitation-issue.helper';
import type { InvitationPolicyPorts } from './identity-invitation.ports';
import type { PlatformAdministratorInvitationIssueDto } from './dto/platform-administrator-invitation.dto';
import type { IdentityInvitationIssuedDto } from './dto/identity-invitation.dto';

/** The only role this control-plane operation can invite (never a school-content capability). */
export const PLATFORM_INVITED_CEILING_REF = 'ceiling:school_administrator';

export interface PlatformInvitationActor {
  principalId: string;
  impersonated: boolean;
  aal2: boolean;
}

/**
 * INV-AUTHZ-044 / feature 30 V1 catalogue ("only the operator invites
 * administrators") / feature 21 FR-020: a live platform operator issues ONE
 * pending school_administrator invitation into a named tenant and leaf school.
 * Platform-scope (tenant-less) control-plane class (ADR-006, RBAC.md): the
 * target is client-named but SERVER-VALIDATED, authority is read from the
 * grant store, never a label. Order: impersonation, aal2, operator, tenant
 * exists and is not restricted/suspended/cancelled, leaf school of that tenant,
 * self-target; all before any row or notification. The row, hashing, quota,
 * intent idempotency, audit and delivery are the existing invitation issue.
 */
export async function issuePlatformAdministratorInvitation(
  deps: { prisma: PrismaService; ports: InvitationPolicyPorts },
  actor: PlatformInvitationActor,
  tenantId: string,
  dto: PlatformAdministratorInvitationIssueDto,
  now: Date = new Date(),
): Promise<IdentityInvitationIssuedDto> {
  if (actor.impersonated)
    refuse(ErrorCode.ACCESS_GRANT_SELF_ESCALATION, 'Not while impersonating');
  if (!actor.aal2)
    refuse(ErrorCode.AUTH_MFA_REQUIRED, 'A verified second factor is required');
  const { prisma } = deps;
  const own = await livePlatformRoleGrants(prisma, {
    principalId: actor.principalId,
    now,
  });
  if (own.length === 0)
    refuse(ErrorCode.ACCESS_AUTHORITY_DENIED, 'Not permitted');
  const tenant = await prisma.tenants.findUnique({
    where: { id: tenantId },
    select: { id: true, status: true, is_active: true },
  });
  // Missing, decommissioned/cancelled/terminated or inactive: not found.
  const lifecycle = tenantLifecycleFromRow(tenant);
  if (!tenant || lifecycle === null)
    refuse(ErrorCode.ACCESS_GRANT_NOT_FOUND, 'Not found');
  const boundary = await loadLifecycleBoundaryState(prisma, tenantId);
  const verdict = evaluateLifecycleBoundary(
    { ...boundary, tenantLifecycle: lifecycle },
    {},
    now,
    tenantId,
  );
  if (verdict.verdict === 'deny') {
    throw new DomainException(
      verdict.code,
      'The tenant cannot take new administrators now',
    );
  }
  await assertLeafSchool(prisma, tenantId, dto.leaf_school_id);
  const self = await prisma.profiles.findUnique({
    where: { id: actor.principalId },
    select: { email: true, status: true, archived_at: true },
  });
  if (!isLiveOperatorProfile(self))
    refuse(ErrorCode.ACCESS_AUTHORITY_DENIED, 'Not permitted');
  if (
    self?.email &&
    digestInvitationContact(self.email) ===
      digestInvitationContact(dto.contact_email)
  ) {
    refuse(
      ErrorCode.ACCESS_GRANT_SELF_ESCALATION,
      'You cannot invite yourself',
    );
  }
  return issueIdentityInvitation(
    deps,
    {
      tenantId,
      actorUserId: actor.principalId,
      // The one validated leaf only; never tenant-wide.
      scope: { tenantWide: false, organizationIds: [dto.leaf_school_id] },
      now,
    },
    {
      intent_id: dto.intent_id,
      organization_id: dto.leaf_school_id,
      contact_email: dto.contact_email,
      capability_ceiling_ref: PLATFORM_INVITED_CEILING_REF,
    },
  );
}
