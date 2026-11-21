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
import { deprovisionProfile } from './users-deprovision.helper';
import { updateForcedPassword } from './users-password-change.helper';
import { endAssuranceAfterPasswordChange } from '../security/factor-removal-revocation.helper';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { createScopedProfile } from './users-create-school.helper';
import { profileOrganizationAuthorityWhere } from './users-profile-organization-scope.helper';
import {
  PROFILE_DIRECTORY_SELECT,
  loadUsersDirectoryPage,
} from './users-directory-page.helper';
import type { ListUsersQueryDto } from './dto/list-users-query.dto';
import { assertUnchangedProfileEmail } from './users-profile-email-identity.helper';
import { resolveCreateIdentityEmail } from './users-create-identity.helper';

@Injectable()
export class UsersService {
  constructor(
    private prisma: PrismaService,
    private profileService: UsersProfileService,
    @Inject('SUPABASE_CLIENT') private readonly supabase: SupabaseClient,
  ) {}

  private async verifyProfileOwnership(
    id: string,
    tenantId: string,
    scope?: ActorOrganizationScope,
  ) {
    const profile = await this.prisma.profiles.findFirst({
      where: {
        id,
        tenant_id: tenantId,
        ...profileOrganizationAuthorityWhere(scope),
      },
      select: { id: true, email: true },
    });
    if (!profile) {
      throw new NotFoundException('Profile not found');
    }
    return profile;
  }

  async create(
    tenantId: string,
    data: Prisma.profilesUncheckedCreateInput,
    scope?: ActorOrganizationScope,
  ) {
    // INV-TENANCY-026/027: bind the email to the auth identity and require a
    // pending invitation for this tenant before any profile row is written.
    const email = await resolveCreateIdentityEmail(
      this.prisma,
      tenantId,
      data.id,
      data.email,
    );
    try {
      return await createScopedProfile(
        this.prisma,
        tenantId,
        data,
        email,
        scope,
      );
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

  async findAll(
    tenantId: string,
    scope?: ActorOrganizationScope,
    query: ListUsersQueryDto = {},
  ) {
    return loadUsersDirectoryPage(this.prisma, tenantId, scope, query);
  }

  async findOne(tenantId: string, id: string, scope?: ActorOrganizationScope) {
    const profile = await this.prisma.profiles.findFirst({
      where: {
        id,
        tenant_id: tenantId,
        ...profileOrganizationAuthorityWhere(scope),
      },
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

  async update(
    tenantId: string,
    id: string,
    data: Prisma.profilesUpdateInput,
    scope?: ActorOrganizationScope,
  ) {
    const current = await this.verifyProfileOwnership(id, tenantId, scope);
    const { school_id: _pendingSchoolId, ...appliedData } =
      data as Prisma.profilesUncheckedUpdateInput;
    // INV-TENANCY-026: the sign-in email cannot change through the directory.
    const email = assertUnchangedProfileEmail(current.email, appliedData.email);
    return this.prisma.profiles.update({
      where: { id },
      data: { ...appliedData, email },
      select: PROFILE_DIRECTORY_SELECT,
    });
  }

  async remove(
    tenantId: string,
    id: string,
    actorUserId: string,
    scope?: ActorOrganizationScope,
  ) {
    await this.verifyProfileOwnership(id, tenantId, scope);
    // Revoke this tenant's roles, then let the identity-lifecycle decision run
    // (see users-deprovision.helper.ts): a hard profile delete left the auth
    // user, their user_roles and their live sessions intact, so a "deleted"
    // user kept authenticating with their roles. When no grant remains
    // anywhere the identity is archived, its sessions end everywhere and the
    // auth user is banned; the route returns only { id, removed: true }, so a
    // tenant admin never learns whether a grant survives in another tenant.
    return deprovisionProfile(
      this.prisma,
      this.supabase,
      tenantId,
      id,
      actorUserId,
    );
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

  async updateForcedPassword(userId: string, newPassword: string) {
    await updateForcedPassword(this.supabase, userId, newPassword);
    await endAssuranceAfterPasswordChange(this.prisma, userId); // F42 FR-016
  }

  async clearMustChangePassword(userId: string) {
    await this.prisma.profiles.updateMany({
      where: { id: userId },
      data: { must_change_password: false },
    });
  }

  getProfilesWithRoles(tenantId: string, scope?: ActorOrganizationScope) {
    return this.profileService.getProfilesWithRoles(tenantId, scope);
  }
}
