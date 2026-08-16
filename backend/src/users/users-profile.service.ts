import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { ProfileRolePageQueryDto } from './dto/profile-role-page.dto';
import { getProfilesWithRolesPage } from './users-profile-role-page.helper';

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

  async getProfilesWithRoles(tenantId: string) {
    const profiles = await this.prisma.profiles.findMany({
      where: { tenant_id: tenantId },
      orderBy: { full_name: 'asc' },
      take: 100,
    });

    const userRoles = await this.prisma.user_roles.findMany({
      where: {
        tenant_id: tenantId,
        user_id: { in: profiles.map((p) => p.id) },
      },
      select: { user_id: true, role: true },
      take: 500,
    });

    return profiles.map((profile) => ({
      ...profile,
      roles: userRoles
        .filter((ur) => ur.user_id === profile.id)
        .map((ur) => ({ role: ur.role })),
    }));
  }

  getProfilesWithRolesPage(tenantId: string, query: ProfileRolePageQueryDto) {
    return getProfilesWithRolesPage(this.prisma, tenantId, query);
  }
}
