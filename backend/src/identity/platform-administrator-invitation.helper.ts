import { ErrorCode } from '../common/errors/error-codes';
import { DomainException } from '../common/errors/domain.exception';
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
import { writeControlAudit } from '../cohort-profiles/control-plane-audit.helper';
import { digestInvitationContact } from './identity-invitation-token.helper';
import {
  issueIdentityInvitation,
  type InvitationIssueDeps,
} from './identity-invitation-issue.helper';
import type { PlatformAdministratorInvitationIssueDto } from './dto/platform-administrator-invitation.dto';
import type { IdentityInvitationIssuedWithLinkDto } from './dto/identity-invitation.dto';

/** The only role this control-plane operation can invite (never a school-content capability). */
export const PLATFORM_INVITED_CEILING_REF = 'ceiling:school_administrator';

export interface PlatformInvitationActor {
  principalId: string;
  impersonated: boolean;
  aal2: boolean;
}

/**
 * A tenant may take a new administrator only when it exists and is not
 * restricted, suspended or cancelled, and only into a leaf school of its own.
 */
export async function assertTenantTakesAdministrator(
  prisma: InvitationIssueDeps['prisma'],
  tenantId: string,
  leafSchoolId: string,
  now: Date,
): Promise<void> {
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
  await assertLeafSchool(prisma, tenantId, leafSchoolId);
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
async function validateAndIssue(
  deps: InvitationIssueDeps,
  actor: PlatformInvitationActor,
  tenantId: string,
  dto: PlatformAdministratorInvitationIssueDto,
  now: Date = new Date(),
): Promise<IdentityInvitationIssuedWithLinkDto> {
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
  await assertTenantTakesAdministrator(
    prisma,
    tenantId,
    dto.leaf_school_id,
    now,
  );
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

/**
 * Control-plane audit of every refusal (INV-AUTHZ-044): outcome code and the
 * operator principal id only; never the tenant, school, contact, token or intent.
 */
export async function withPlatformRefusalAudit<T>(
  prisma: InvitationIssueDeps['prisma'],
  actor: PlatformInvitationActor,
  work: () => Promise<T>,
): Promise<T> {
  try {
    return await work();
  } catch (error) {
    const code = (error as { code?: unknown }).code;
    try {
      await writeControlAudit(prisma, {
        action: 'identity.platform_invitation.refused',
        resource_type: 'identity_invitation',
        resource_id: null,
        outcome_code:
          typeof code === 'string' && /^[A-Z0-9_.]{1,64}$/.test(code)
            ? code
            : 'REFUSED',
        actor_id: actor.principalId,
      });
    } catch {
      // An audit failure never replaces the refusal the caller must see.
    }
    throw error;
  }
}

export async function issuePlatformAdministratorInvitation(
  deps: InvitationIssueDeps,
  actor: PlatformInvitationActor,
  tenantId: string,
  dto: PlatformAdministratorInvitationIssueDto,
  now: Date = new Date(),
): Promise<IdentityInvitationIssuedWithLinkDto> {
  return withPlatformRefusalAudit(deps.prisma, actor, () =>
    validateAndIssue(deps, actor, tenantId, dto, now),
  );
}
