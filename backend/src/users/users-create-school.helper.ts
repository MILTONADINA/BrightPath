import { NotFoundException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';
import { PROFILE_DIRECTORY_SELECT } from './users-directory-page.helper';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { resolveGrantOrganizationId } from '../auth/role-grant-scope.helper';

/**
 * INV-TENANCY-002: the school a newly created profile is filed under.
 *
 * - A school-scoped creator files it under its own school; a creator scoped to
 *   several schools names one with `organization_id`, which must be in scope.
 * - A tenant-wide creator may name a school, which must belong to the tenant;
 *   without one the profile keeps no school (existing behaviour).
 *
 * Returns undefined when no school is to be written.
 */
export async function resolveCreateProfileSchool(
  prisma: PrismaService,
  tenantId: string,
  scope: ActorOrganizationScope | undefined,
  requestedOrganizationId: string | undefined,
): Promise<string | undefined> {
  if (scope && !scope.tenantWide) {
    return (
      resolveGrantOrganizationId(scope, requestedOrganizationId) ?? undefined
    );
  }
  if (!requestedOrganizationId) return undefined;
  const school = await prisma.organizations.findFirst({
    where: { id: requestedOrganizationId, tenant_id: tenantId },
    select: { id: true },
  });
  if (!school) throw new NotFoundException('School not found');
  return school.id;
}

/**
 * Writes a new directory profile with the identity-bound email (INV-TENANCY-026)
 * and the school chosen by resolveCreateProfileSchool (INV-TENANCY-002).
 */
export async function createScopedProfile(
  prisma: PrismaService,
  tenantId: string,
  data: Prisma.profilesUncheckedCreateInput,
  email: string,
  scope: ActorOrganizationScope | undefined,
) {
  const {
    school_id: _pendingSchoolId,
    organization_id: requestedSchool,
    ...appliedData
  } = data;
  const creatorSchool = await resolveCreateProfileSchool(
    prisma,
    tenantId,
    scope,
    requestedSchool ?? undefined,
  );
  return prisma.profiles.create({
    data: {
      ...appliedData,
      email,
      tenant_id: tenantId,
      ...(creatorSchool !== undefined && { organization_id: creatorSchool }),
    },
    select: PROFILE_DIRECTORY_SELECT,
  });
}
