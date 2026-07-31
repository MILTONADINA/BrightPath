import { ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { roleRequiresOrganization } from './onboarding-invitation-acceptance.guard';

const MISSING_ORGANIZATION =
  'Cannot create this invitation without an organization assignment';

/**
 * Resolve an organization-bound invitation from the inviter's own canonical
 * profile context. The client never supplies this FK, and both the profile and
 * organization lookups are tenant-scoped because backend Prisma bypasses RLS.
 */
export async function resolveInvitationOrganization(
  prisma: PrismaService,
  tenantId: string,
  invitedByUserId: string,
  invitedRole: string,
): Promise<string | null> {
  if (!roleRequiresOrganization(invitedRole)) return null;

  const profile = await prisma.profiles.findFirst({
    where: { id: invitedByUserId, tenant_id: tenantId },
    select: { organization_id: true, school_id: true },
  });
  const organizationId = profile?.organization_id ?? profile?.school_id;
  if (!organizationId) {
    throw new ForbiddenException(MISSING_ORGANIZATION);
  }

  const organization = await prisma.organizations.findFirst({
    where: { id: organizationId, tenant_id: tenantId },
    select: { id: true },
  });
  if (!organization) {
    throw new ForbiddenException(MISSING_ORGANIZATION);
  }
  return organization.id;
}
