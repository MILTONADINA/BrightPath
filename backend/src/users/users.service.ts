import {
  Injectable,
  Inject,
  NotFoundException,
  BadRequestException,
  ConflictException,
} from '@nestjs/common';
import { SupabaseClient } from '@supabase/supabase-js';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { UsersProfileService } from './users-profile.service';
import {
  assertActorCanDeprovision,
  deprovisionProfile,
} from './users-deprovision.helper';
import { updateForcedPassword } from './users-password-change.helper';

/**
 * PII clamp for admin/directory reads of profiles. Drops `phone` and
 * `consents` (Json PII) which the user directory does not render. Applied to
 * the multi-record `findAll` (exposed to TEACHER) and, for consistency, to the
 * single-record `findOne`/`findByEmail`. Mutation paths keep the full row.
 */
const PROFILE_DIRECTORY_SELECT = {
  id: true,
  tenant_id: true,
  school_id: true,
  organization_id: true,
  full_name: true,
  email: true,
  gender: true,
  avatar_url: true,
  status: true,
  onboarding_complete: true,
  email_verified: true,
  must_change_password: true,
  archived_at: true,
  created_at: true,
  updated_at: true,
} as const;

@Injectable()
export class UsersService {
  constructor(
    private prisma: PrismaService,
    private profileService: UsersProfileService,
    @Inject('SUPABASE_CLIENT') private readonly supabase: SupabaseClient,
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
    try {
      return await this.prisma.profiles.create({
        data: { ...data, tenant_id: tenantId },
      });
    } catch (err) {
      // profiles.id is a non-defaulted FK to the auth user, so a caller-supplied
      // id that does not reference an existing auth user (P2003) — or a
      // duplicate id/email (P2002) — must surface as a clean 4xx, not a raw 500.
      if (err instanceof Prisma.PrismaClientKnownRequestError) {
        if (err.code === 'P2002') {
          throw new ConflictException(
            'A user with this id or email already exists',
          );
        }
        if (err.code === 'P2003' || err.code === 'P2025') {
          throw new BadRequestException(
            'id must reference an existing auth user',
          );
        }
      }
      throw err;
    }
  }

  async findAll(tenantId: string) {
    return this.prisma.profiles.findMany({
      where: { tenant_id: tenantId },
      select: PROFILE_DIRECTORY_SELECT,
      take: 100,
    });
  }

  async findOne(tenantId: string, id: string) {
    const profile = await this.prisma.profiles.findFirst({
      where: { id, tenant_id: tenantId },
      select: PROFILE_DIRECTORY_SELECT,
    });
    if (!profile) {
      throw new NotFoundException('Profile not found');
    }
    return profile;
  }

  async findByEmail(tenantId: string, email: string) {
    return this.prisma.profiles.findFirst({
      where: { email, tenant_id: tenantId },
      select: PROFILE_DIRECTORY_SELECT,
    });
  }

  async update(tenantId: string, id: string, data: Prisma.profilesUpdateInput) {
    await this.verifyProfileOwnership(id, tenantId);
    return this.prisma.profiles.update({ where: { id }, data });
  }

  async remove(tenantId: string, id: string, actorUserId: string) {
    await this.verifyProfileOwnership(id, tenantId);
    await assertActorCanDeprovision(this.prisma, tenantId, actorUserId, id);
    // Archive + revoke roles + end sessions (see users-deprovision.helper.ts):
    // a hard profile delete left the auth user, their user_roles and their live
    // sessions intact, so a "deleted" user kept authenticating with their roles.
    return deprovisionProfile(this.prisma, tenantId, id);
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

  async getMustChangePassword(userId: string): Promise<boolean> {
    const profile = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { must_change_password: true },
    });
    return profile?.must_change_password ?? false;
  }

  updateForcedPassword(userId: string, newPassword: string) {
    return updateForcedPassword(this.supabase, userId, newPassword);
  }

  async clearMustChangePassword(userId: string) {
    await this.prisma.profiles.updateMany({
      where: { id: userId },
      data: { must_change_password: false },
    });
  }

  getProfilesWithRoles(tenantId: string) {
    return this.profileService.getProfilesWithRoles(tenantId);
  }
}
