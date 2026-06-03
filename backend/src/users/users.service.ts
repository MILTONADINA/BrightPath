import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { UsersProfileService } from './users-profile.service';

@Injectable()
export class UsersService {
  constructor(
    private prisma: PrismaService,
    private profileService: UsersProfileService,
  ) {}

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
      data: { ...data, tenant_id: tenantId },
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
    return this.prisma.profiles.update({ where: { id }, data });
  }

  async remove(tenantId: string, id: string) {
    await this.verifyProfileOwnership(id, tenantId);
    return this.prisma.profiles.delete({ where: { id } });
  }

  // ── Delegated to UsersProfileService ──

  getProfile(userId: string) {
    return this.profileService.getProfile(userId);
  }

  updateProfile(userId: string, data: UpdateProfileDto) {
    return this.profileService.updateProfile(userId, data);
  }

  updateProfileConsents(userId: string, consents: Prisma.InputJsonValue) {
    return this.profileService.updateProfileConsents(userId, consents);
  }

  markOnboardingComplete(userId: string) {
    return this.profileService.markOnboardingComplete(userId);
  }

  getProfilesWithRoles(tenantId: string) {
    return this.profileService.getProfilesWithRoles(tenantId);
  }
}
