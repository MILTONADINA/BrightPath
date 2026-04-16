import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';
import { UpdateProfileDto } from './dto/update-profile.dto';

@Injectable()
export class UsersService {
  constructor(private prisma: PrismaService) {}

  // ============================================
  // TENANT OWNERSHIP VERIFICATION
  // ============================================

  private async verifyProfileOwnership(id: string, tenantId: string) {
    const profile = await this.prisma.profiles.findFirst({
      where: { id, tenant_id: tenantId },
    });
    if (!profile) {
      throw new NotFoundException('Profile not found');
    }
    return profile;
  }

  // ============================================
  // ADMIN USER MANAGEMENT (tenant-scoped)
  // ============================================

  async create(tenantId: string, data: Prisma.profilesUncheckedCreateInput) {
    return this.prisma.profiles.create({
      data: {
        ...data,
        tenant_id: tenantId,
      },
    });
  }

  async findAll(tenantId: string) {
    return this.prisma.profiles.findMany({
      where: { tenant_id: tenantId },
      take: 100,
    });
  }

  async findOne(tenantId: string, id: string) {
    const profile = await this.prisma.profiles.findFirst({
      where: { id, tenant_id: tenantId },
    });
    if (!profile) {
      throw new NotFoundException('Profile not found');
    }
    return profile;
  }

  async findByEmail(tenantId: string, email: string) {
    return this.prisma.profiles.findFirst({
      where: { email, tenant_id: tenantId },
    });
  }

  async update(tenantId: string, id: string, data: Prisma.profilesUpdateInput) {
    await this.verifyProfileOwnership(id, tenantId);
    return this.prisma.profiles.update({
      where: { id },
      data,
    });
  }

  async remove(tenantId: string, id: string) {
    await this.verifyProfileOwnership(id, tenantId);
    return this.prisma.profiles.delete({
      where: { id },
    });
  }

  // ==================== Profile Methods ====================

  /**
   * Get user profile by user ID
   * The profile ID matches the auth user ID
   */
  async getProfile(userId: string) {
    let profile = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: {
        id: true,
        tenant_id: true,
        school_id: true,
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
      // Lazy creation: Use auth.users data to create profile
      const authUser = await this.prisma.auth_users.findUnique({
        where: { id: userId },
      });

      if (authUser) {
        // Create profile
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

        // Refetch
        profile = await this.prisma.profiles.findUnique({
          where: { id: userId },
          select: {
            id: true,
            tenant_id: true,
            school_id: true,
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

  /**
   * Update user profile
   */
  async updateProfile(userId: string, data: UpdateProfileDto) {
    // Verify profile exists
    const existing = await this.prisma.profiles.findUnique({
      where: { id: userId },
    });

    if (!existing) {
      throw new NotFoundException('Profile not found');
    }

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

  /**
   * Update profile consents (for consent step)
   */
  async updateProfileConsents(userId: string, consents: Prisma.InputJsonValue) {
    const existing = await this.prisma.profiles.findUnique({
      where: { id: userId },
    });

    if (!existing) {
      throw new NotFoundException('Profile not found');
    }

    return this.prisma.profiles.update({
      where: { id: userId },
      data: {
        consents,
        updated_at: new Date(),
      },
    });
  }

  /**
   * Mark user onboarding as complete
   */
  async markOnboardingComplete(userId: string) {
    return this.prisma.profiles.update({
      where: { id: userId },
      data: {
        onboarding_complete: true,
        updated_at: new Date(),
      },
    });
  }
  /**
   * Get all user profiles with roles for a tenant
   */
  async getProfilesWithRoles(tenantId: string) {
    const profiles = await this.prisma.profiles.findMany({
      where: { tenant_id: tenantId },
      orderBy: {
        full_name: 'asc',
      },
      take: 100,
    });

    // Fetch roles separately since relation is missing in Prisma schema
    const userRoles = await this.prisma.user_roles.findMany({
      where: {
        tenant_id: tenantId,
        user_id: { in: profiles.map((p) => p.id) },
      },
      select: {
        user_id: true,
        role: true,
      },
      take: 500,
    });

    return profiles.map((profile) => ({
      ...profile,
      roles: userRoles
        .filter((ur) => ur.user_id === profile.id)
        .map((ur) => ({ role: ur.role })),
    }));
  }
}
