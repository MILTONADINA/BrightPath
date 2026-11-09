import { Prisma } from '@prisma/client';
import { APP_ROLES, normalizeRole } from '../auth/app-roles';
import {
  DOMAIN_ONBOARDING_REQUIRED,
  normalizeCustomInvitationRole,
} from './custom-invitation-role.policy';

export const CLAIM_LOST = 'Invitation is no longer available';
export const CROSS_TENANT_ACCOUNT =
  'This account already belongs to a different tenant';
export const INVALID_ORGANIZATION =
  'Invitation is missing a valid organization binding';

const ORGANIZATION_OPTIONAL_ROLES = new Set<string>([
  APP_ROLES.VENDOR,
  APP_ROLES.PLATFORM_ADMIN,
  APP_ROLES.OWNER,
]);

export class InvitationAcceptanceGuardError extends Error {}

export function roleRequiresOrganization(role: string): boolean {
  const normalized = normalizeRole(role);
  return !normalized || !ORGANIZATION_OPTIONAL_ROLES.has(normalized);
}

interface ClaimableInvitation {
  id: string;
  tenant_id: string;
  organization_id: string | null;
  school_id?: string | null;
  email?: string | null;
  role: string;
}

type OrganizationLookupClient = Pick<Prisma.TransactionClient, 'organizations'>;

export async function validateInvitationOrganization(
  tx: OrganizationLookupClient,
  invitation: ClaimableInvitation,
): Promise<string | null> {
  // The legacy school_id is an organization binding only for roles that need
  // one. A tenant-wide grant (organization_id null, e.g. owner) must not be
  // narrowed by a stale school_id left on a row (INV-TENANCY-002).
  const organizationId =
    invitation.organization_id ??
    (roleRequiresOrganization(invitation.role)
      ? (invitation.school_id ?? null)
      : null);
  if (!organizationId && roleRequiresOrganization(invitation.role)) {
    throw new InvitationAcceptanceGuardError(INVALID_ORGANIZATION);
  }
  if (organizationId) {
    const organization = await tx.organizations.findFirst({
      where: { id: organizationId, tenant_id: invitation.tenant_id },
      select: { id: true },
    });
    if (!organization) {
      throw new InvitationAcceptanceGuardError(INVALID_ORGANIZATION);
    }
  }
  return organizationId;
}

export async function claimInvitation(
  tx: Prisma.TransactionClient,
  invitation: ClaimableInvitation,
  tokenHash: string,
  acceptedAt: Date,
): Promise<{
  organizationId: string | null;
  role: string;
  provisionsPrincipal: boolean;
}> {
  const identityRole = normalizeCustomInvitationRole(invitation.role);
  const normalizedRole = normalizeRole(invitation.role);
  const provisionsPrincipal = normalizedRole === APP_ROLES.PRINCIPAL;
  const role = identityRole ?? (provisionsPrincipal ? normalizedRole : null);
  if (!role) {
    throw new InvitationAcceptanceGuardError(DOMAIN_ONBOARDING_REQUIRED);
  }
  // The claim re-states every binding the caller was checked against (email,
  // grant role, organization). If the row changed after it was read, the
  // claim matches nothing and acceptance loses rather than widening the grant.
  const claim = await tx.user_invitations_v2.updateMany({
    where: {
      id: invitation.id,
      tenant_id: invitation.tenant_id,
      invitation_token: tokenHash,
      status: 'pending',
      expires_at: { gt: acceptedAt },
      email: invitation.email ?? null,
      role: invitation.role,
      organization_id: invitation.organization_id ?? null,
    },
    data: { status: 'accepted', accepted_at: acceptedAt },
  });
  if (claim.count !== 1) {
    throw new InvitationAcceptanceGuardError(CLAIM_LOST);
  }

  return {
    organizationId: await validateInvitationOrganization(tx, invitation),
    role,
    provisionsPrincipal,
  };
}
