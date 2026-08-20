import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { ProfileRolePageQueryDto } from './dto/profile-role-page.dto';
import { getProfilesWithRolesPage } from './users-profile-role-page.helper';
import { getAllTenantProfilesWithRoles } from './users-profile-roles-complete.helper';

/**
 * UsersProfileService — profile CRUD methods split from UsersService.
 */
@Injectable()
export class UsersProfileService {
  constructor(private prisma: PrismaService) {}

  async getProfile(userId: string) {
    let profile = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: {
        id: true,
        tenant_id: true,
        school_id: true,
        organization_id: true,
        full_name: true,
        email: true,
        phone: true,
        gender: true,
        avatar_url: true,
        status: true,
        onboarding_complete: true,
        consents: true,
        created_at: true,
        updated_at: true,
      },
    });

    if (!profile) {
      const authUser = await this.prisma.auth_users.findUnique({
        where: { id: userId },
      });

      if (authUser) {
        await this.prisma.profiles.create({
          data: {
            id: userId,
            email: authUser.email,
            full_name:
              (authUser.raw_user_meta_data as { full_name?: string } | null)
                ?.full_name || '',
            status: 'active',
            onboarding_complete: false,
          },
        });

        profile = await this.prisma.profiles.findUnique({
          where: { id: userId },
          select: {
            id: true,
            tenant_id: true,
            school_id: true,
            organization_id: true,
            full_name: true,
            email: true,
            phone: true,
            gender: true,
            avatar_url: true,
            status: true,
            onboarding_complete: true,
            consents: true,
            created_at: true,
            updated_at: true,
          },
        });
      }
    }

    if (!profile) {
      throw new NotFoundException('Profile not found');
    }

    return profile;
  }

  async updateProfile(userId: string, data: UpdateProfileDto) {
    const existing = await this.prisma.profiles.findUnique({
      where: { id: userId },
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
      select: {
        id: true,
        tenant_id: true,
        school_id: true,
        organization_id: true,
        full_name: true,
        email: true,
        phone: true,
        gender: true,
        avatar_url: true,
        status: true,
        onboarding_complete: true,
        consents: true,
        created_at: true,
        updated_at: true,
      },
    });
  }

  async updateProfileConsents(userId: string, consents: Prisma.InputJsonValue) {
    const existing = await this.prisma.profiles.findUnique({
      where: { id: userId },
    });
    if (!existing) throw new NotFoundException('Profile not found');

    return this.prisma.profiles.update({
      where: { id: userId },
      data: { consents, updated_at: new Date() },
    });
  }

  async markOnboardingComplete(userId: string) {
    return this.prisma.profiles.update({
      where: { id: userId },
      data: { onboarding_complete: true, updated_at: new Date() },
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
  getProfilesWithRoles(tenantId: string) {
    return getAllTenantProfilesWithRoles(this.prisma, tenantId);
  }

  getProfilesWithRolesPage(tenantId: string, query: ProfileRolePageQueryDto) {
    return getProfilesWithRolesPage(this.prisma, tenantId, query);
  }
}
