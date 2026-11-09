import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { APP_ROLES } from '../auth/app-roles';
import { resolveActorCapabilityOrganizationScope } from '../common/organization-scope.helper';

/**
 * INV-TENANCY-002 / INV-TENANCY-024: the legacy import links only a profile the
 * caller's admin row can reach (a school in that row's scope, or any school for
 * a tenant-wide admin) AND that holds a student role row for its school. A
 * profile outside the caller's schools answers like a missing one.
 */
export async function resolveLegacyImportProfile(
  prisma: PrismaService,
  tenantId: string,
  actorUserId: string,
  profileId: string,
): Promise<{ full_name: string | null; organization_id: string | null }> {
  const scope = await resolveActorCapabilityOrganizationScope(
    prisma,
    tenantId,
    actorUserId,
    [APP_ROLES.ADMIN],
  );
  const profile = await prisma.profiles.findFirst({
    where: {
      id: profileId,
      tenant_id: tenantId,
      ...(scope.tenantWide
        ? {}
        : { organization_id: { in: scope.organizationIds } }),
    },
    select: { full_name: true, organization_id: true },
  });
  if (!profile) {
    throw new NotFoundException('Profile not found for this tenant');
  }
  // ParentChildGuard treats students.profile_id == auth user as self access, so
  // a non-student profile must never become a student record's profile.
  const studentRow = await prisma.user_roles.findFirst({
    where: {
      user_id: profileId,
      tenant_id: tenantId,
      role: APP_ROLES.STUDENT,
      OR: [
        { organization_id: profile.organization_id },
        { organization_id: null },
      ],
    },
    select: { id: true },
  });
  if (!studentRow) {
    throw new ForbiddenException('Profile is not a student identity');
  }
  return profile;
}
