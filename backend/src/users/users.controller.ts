import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  UseGuards,
  BadRequestException,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { Prisma } from '@prisma/client';
import { UsersService } from './users.service';
import { SecurityService } from '../security/security.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { SkipRoles } from '../auth/skip-roles.decorator';
import { AllowPasswordChange } from '../auth/allow-password-change.decorator';
import { CurrentUser } from '../auth/current-user.decorator';
import { ApiSyncReplayIdentity } from '../auth/sync-replay.decorator';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { UpdateConsentsDto } from './dto/update-consents.dto';
import { MarkPasswordChangedDto } from './dto/mark-password-changed.dto';
import { PasswordPolicy } from '../auth/password-policy';
import { SelfIdentityRead } from './self-identity-read.decorator';
import { AllowWithoutMfa } from '../auth/allow-without-mfa.decorator';
import { AllowDuringTenantRestriction } from '../auth/allow-during-tenant-restriction.decorator';
import { terminateOtherSessionsPreservingCaller } from '../security/session-termination.helper';
import { rotateForcedPassword } from './users-password-change.helper';

interface AuthenticatedUser {
  sub: string;
  tenant_id?: string;
  sessionId?: string | null;
}
@ApiTags('Users')
@ApiBearerAuth('supabase-jwt')
@Controller('users')
@UseGuards(SupabaseGuard, RolesGuard)
export class UsersController {
  constructor(
    private readonly usersService: UsersService,
    private readonly securityService: SecurityService,
  ) {}

  @Get('me/profile')
  @SkipRoles() // Purely self-scoped (JWT sub) — any authenticated role may manage their own profile/settings
  @SelfIdentityRead() // skips subscription + reachable under password-change/MFA blocks, to render the gate screens
  @ApiOperation({ summary: 'Get current user profile' })
  @ApiResponse({ status: 200, description: 'User profile returned' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async getMyProfile(@CurrentUser() user: AuthenticatedUser) {
    return this.usersService.getProfile(user.sub);
  }

  @Patch('me/profile')
  @ApiSyncReplayIdentity()
  @SkipRoles() // Purely self-scoped (JWT sub) — any authenticated role may manage their own profile/settings
  @ApiOperation({ summary: 'Update current user profile' })
  @ApiResponse({ status: 200, description: 'Profile updated' })
  @ApiResponse({ status: 400, description: 'Validation error' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async updateMyProfile(
    @CurrentUser() user: AuthenticatedUser,
    @Body() data: UpdateProfileDto,
  ) {
    return this.usersService.updateProfile(user.sub, data);
  }

  @Patch('me/consents')
  @SkipRoles() // Purely self-scoped (JWT sub) — any authenticated role may manage their own profile/settings
  @ApiOperation({ summary: 'Update current user consent preferences' })
  @ApiResponse({ status: 200, description: 'Consents updated' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async updateMyConsents(
    @CurrentUser() user: AuthenticatedUser,
    @Body() data: UpdateConsentsDto,
  ) {
    return this.usersService.updateProfileConsents(
      user.sub,
      data.consents as Prisma.InputJsonValue,
    );
  }

  @Post('me/onboarding-complete')
  @SkipRoles() // Purely self-scoped (JWT sub) — any authenticated role may manage their own profile/settings
  @ApiOperation({ summary: 'Mark onboarding as complete for the current user' })
  @ApiResponse({ status: 201, description: 'Onboarding marked complete' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async markOnboardingComplete(@CurrentUser() user: AuthenticatedUser) {
    return this.usersService.markOnboardingComplete(user.sub);
  }

  @Get('me/password-status')
  @SkipRoles() // Purely self-scoped (JWT sub) — any authenticated role may manage their own profile/settings
  @SelfIdentityRead() // skips subscription + reachable under password-change/MFA blocks (guards would deadlock)
  @ApiOperation({ summary: 'Check if user must change their password' })
  @ApiResponse({ status: 200, description: 'Password status returned' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async getPasswordStatus(@CurrentUser() user: AuthenticatedUser) {
    const must_change_password = await this.usersService.getMustChangePassword(
      user.sub,
    );
    return { must_change_password };
  }

  @Post('me/password-changed')
  @SkipRoles() // Purely self-scoped (JWT sub) — any authenticated role may manage their own profile/settings
  @AllowPasswordChange() // CRITICAL: this clears must_change_password — must stay reachable or the user is locked out
  @AllowDuringTenantRestriction() // FR-023: the acknowledgement stays reachable while the tenant is restricted
  @AllowWithoutMfa() // ...and MFA-exempt: password rotation comes FIRST, so a
  // user under both blocks can clear this one and then reach MFA enrolment
  @ApiOperation({ summary: 'Acknowledge password change' })
  @ApiResponse({ status: 201, description: 'Password change acknowledged' })
  @ApiResponse({
    status: 400,
    description: 'Password does not meet policy requirements',
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async markPasswordChanged(
    @CurrentUser() user: AuthenticatedUser,
    @Body() body: MarkPasswordChangedDto,
  ) {
    const result = PasswordPolicy.validate(body?.newPassword ?? '');
    if (!result.valid) {
      throw new BadRequestException({
        message: 'Password does not meet policy requirements',
        errors: result.errors,
      });
    }

    await rotateForcedPassword(this.usersService, user.sub, body.newPassword);

    // Keep the CALLER'S OWN session alive: rotating a password ends every OTHER
    // device. Blanket-terminating was a no-op while user_sessions was unwritten;
    // now it would sign the user out the instant they set a new password.
    await terminateOtherSessionsPreservingCaller(this.securityService, {
      userId: user.sub,
      // Never preserve a client-selected row id: the JWT session_id is the
      // only identifier proven to represent this bearer session.
      rowId: null,
      sessionToken: user.sessionId ?? null,
    });

    await this.usersService.clearMustChangePassword(user.sub);
    return { success: true };
  }
}
