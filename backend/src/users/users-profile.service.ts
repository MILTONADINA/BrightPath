import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { ProfileRolePageQueryDto } from './dto/profile-role-page.dto';
import { getProfilesWithRolesPage } from './users-profile-role-page.helper';
import { getAllTenantProfilesWithRoles } from './users-profile-roles-complete.helper';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { endInertPlatformGrants } from '../auth/role-grants/platform-grant-ending.helper';
import { PROFILE_APPLIED_SELECT } from '../common/applied-schema-selects';
import { mergeProfileConsents } from './users-consent-merge.helper';

/** A JSON object value, or an empty object for anything else (fail closed). */
function asJsonObject(value: unknown): Prisma.JsonObject {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? value
    : {};
}

/**
 * UsersProfileService — profile CRUD methods split from UsersService.
 */
@Injectable()
export class UsersProfileService {
  constructor(private prisma: PrismaService) {}

  async getProfile(userId: string) {
    const profile = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: PROFILE_APPLIED_SELECT,
    });
    if (profile) return profile;
    const authUser = await this.prisma.auth_users.findUnique({
      where: { id: userId },
    });
    if (!authUser) throw new NotFoundException('Profile not found');
    return this.prisma.$transaction(async (tx) => {
      // INV-AUTHZ-355: an account that lost its profile keeps no grant.
      await endInertPlatformGrants(tx, {
        userId,
        actorId: userId,
        reason: 'profile_recreated',
      });
      return tx.profiles.upsert({
        where: { id: userId },
        create: {
          id: userId,
          email: authUser.email,
          full_name:
            (authUser.raw_user_meta_data as { full_name?: string } | null)
              ?.full_name || '',
          status: 'active',
          onboarding_complete: false,
        },
        update: {},
        select: PROFILE_APPLIED_SELECT,
      });
    });
  }

  async updateProfile(userId: string, data: UpdateProfileDto) {
    const existing = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { id: true },
    });
    if (!existing) throw new NotFoundException('Profile not found');

    return this.prisma.profiles.update({
      where: { id: userId },
      data: {
        ...(data.full_name !== undefined && { full_name: data.full_name }),
        ...(data.phone !== undefined && { phone: data.phone }),
        ...(data.avatar_url !== undefined && { avatar_url: data.avatar_url }),
        ...(data.gender !== undefined && { gender: data.gender }),
        updated_at: new Date(),
      },
      select: PROFILE_APPLIED_SELECT,
    });
  }

  /**
   * Merge, never replace (INV-DATA-006): keys owned by other writers (photo
   * consent) and the onboarding acceptance timestamps survive a change to one
   * consent category. The merge is one DB statement (INV-CONC-001), so two
   * concurrent consent writes both survive.
   */
  async updateProfileConsents(userId: string, consents: Prisma.InputJsonValue) {
    const updated = await mergeProfileConsents(this.prisma, {
      userId,
      patch: asJsonObject(consents),
    });
    if (updated !== 1) throw new NotFoundException('Profile not found');

    return this.prisma.profiles.findUnique({
      where: { id: userId },
      select: PROFILE_APPLIED_SELECT,
    });
  }

  async markOnboardingComplete(userId: string) {
    return this.prisma.profiles.update({
      where: { id: userId },
      data: { onboarding_complete: true, updated_at: new Date() },
      select: PROFILE_APPLIED_SELECT,
    });
  }

  /**
   * Complete tenant profile+role snapshot.
   *
   * Was `take: 100` profiles + a SHARED `take: 500` across all of their
   * user_roles rows, returned as a bare array with no completeness signal —
   * so "send to all" silently skipped everyone past the 100th profile, and a
   * profile whose roles fell off the aggregate cap came back with an
   * incomplete role list that a replace-the-set write then persisted as the
   * user's whole set. The sweep is bounded and fails closed (413) instead of
   * truncating; slices come from GET /users/profiles-with-roles/page.
   */
  getProfilesWithRoles(tenantId: string, scope?: ActorOrganizationScope) {
    return getAllTenantProfilesWithRoles(this.prisma, tenantId, scope);
  }

  getProfilesWithRolesPage(
    tenantId: string,
    query: ProfileRolePageQueryDto,
    scope?: ActorOrganizationScope,
  ) {
    return getProfilesWithRolesPage(this.prisma, tenantId, query, scope);
  }
}
