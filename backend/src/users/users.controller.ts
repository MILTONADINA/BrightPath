import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  UseGuards,
  ParseUUIDPipe,
  BadRequestException,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiParam,
} from '@nestjs/swagger';
import { Prisma } from '@prisma/client';
import { UsersService } from './users.service';
import { SecurityService } from '../security/security.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { CurrentUser } from '../auth/current-user.decorator';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { CreateUserDto, UpdateUserDto } from './dto/create-user.dto';
import { UpdateConsentsDto, UpdateAccessibilityPreferencesDto } from './dto/update-consents.dto';
import { PasswordPolicy } from '../auth/password-policy';

interface AuthenticatedUser {
  sub: string;
  tenant_id?: string;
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

  // ==================== Profile Endpoints ====================

  /**
   * Get current user's profile
   * Any authenticated user can access their own profile
   */
  @Get('me/profile')
  @Roles(
    UserRole.ADMIN,
    UserRole.PRINCIPAL,
    UserRole.TEACHER,
    UserRole.PARENT,
    UserRole.STUDENT,
    UserRole.HOD,
    UserRole.NURSE,
    UserRole.COUNSELOR,
    UserRole.FINANCE,
    UserRole.EXAM_OFFICER,
    UserRole.OWNER,
  )
  @ApiOperation({ summary: 'Get current user profile' })
  @ApiResponse({ status: 200, description: 'User profile returned' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async getMyProfile(@CurrentUser() user: AuthenticatedUser) {
    return this.usersService.getProfile(user.sub);
  }

  /**
   * Update current user's profile
   * Any authenticated user can update their own profile
   */
  @Patch('me/profile')
  @Roles(
    UserRole.ADMIN,
    UserRole.PRINCIPAL,
    UserRole.TEACHER,
    UserRole.PARENT,
    UserRole.STUDENT,
    UserRole.HOD,
    UserRole.NURSE,
    UserRole.COUNSELOR,
    UserRole.FINANCE,
    UserRole.EXAM_OFFICER,
    UserRole.OWNER,
  )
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

  /**
   * Update current user's consents
   */
  @Patch('me/consents')
  @Roles(
    UserRole.ADMIN,
    UserRole.PRINCIPAL,
    UserRole.TEACHER,
    UserRole.PARENT,
    UserRole.STUDENT,
    UserRole.HOD,
    UserRole.NURSE,
    UserRole.COUNSELOR,
    UserRole.FINANCE,
    UserRole.EXAM_OFFICER,
    UserRole.OWNER,
  )
  @ApiOperation({ summary: 'Update current user consent preferences' })
  @ApiResponse({ status: 200, description: 'Consents updated' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async updateMyConsents(
    @CurrentUser() user: AuthenticatedUser,
    @Body() data: UpdateConsentsDto,
  ) {
    return this.usersService.updateProfileConsents(user.sub, data.consents as Prisma.InputJsonValue);
  }

  /**
   * Mark onboarding complete for current user
   */
  @Post('me/onboarding-complete')
  @Roles(
    UserRole.ADMIN,
    UserRole.PRINCIPAL,
    UserRole.TEACHER,
    UserRole.PARENT,
    UserRole.STUDENT,
    UserRole.HOD,
    UserRole.NURSE,
    UserRole.COUNSELOR,
    UserRole.FINANCE,
    UserRole.EXAM_OFFICER,
    UserRole.OWNER,
  )
  @ApiOperation({ summary: 'Mark onboarding as complete for the current user' })
  @ApiResponse({ status: 201, description: 'Onboarding marked complete' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async markOnboardingComplete(@CurrentUser() user: AuthenticatedUser) {
    return this.usersService.markOnboardingComplete(user.sub);
  }

  /**
   * Check if the current user must change their password.
   * Returns false by default — can be extended when password policy is implemented.
   */
  @Get('me/password-status')
  @Roles(
    UserRole.ADMIN,
    UserRole.PRINCIPAL,
    UserRole.TEACHER,
    UserRole.PARENT,
    UserRole.STUDENT,
    UserRole.HOD,
    UserRole.NURSE,
    UserRole.COUNSELOR,
    UserRole.FINANCE,
    UserRole.EXAM_OFFICER,
    UserRole.OWNER,
  )
  @ApiOperation({ summary: 'Check if user must change their password' })
  @ApiResponse({ status: 200, description: 'Password status returned' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  getPasswordStatus(@CurrentUser() _user: AuthenticatedUser) {
    return { must_change_password: false };
  }

  /**
   * Acknowledge that the current user has changed their password.
   * Clears any must_change_password flag (no-op until password policy is implemented).
   */
  @Post('me/password-changed')
  @Roles(
    UserRole.ADMIN,
    UserRole.PRINCIPAL,
    UserRole.TEACHER,
    UserRole.PARENT,
    UserRole.STUDENT,
    UserRole.HOD,
    UserRole.NURSE,
    UserRole.COUNSELOR,
    UserRole.FINANCE,
    UserRole.EXAM_OFFICER,
    UserRole.OWNER,
  )
  @ApiOperation({ summary: 'Acknowledge password change' })
  @ApiResponse({ status: 201, description: 'Password change acknowledged' })
  @ApiResponse({ status: 400, description: 'Password does not meet policy requirements' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async markPasswordChanged(
    @CurrentUser() user: AuthenticatedUser,
    @Body() body: { newPassword?: string; currentSessionId?: string },
  ) {
    // If a new password is provided, validate against the password policy
    if (body?.newPassword) {
      const result = PasswordPolicy.validate(body.newPassword);
      if (!result.valid) {
        throw new BadRequestException({
          message: 'Password does not meet policy requirements',
          errors: result.errors,
        });
      }
    }

    // Invalidate all other sessions on password change for security
    if (body?.currentSessionId) {
      await this.securityService.executeTerminateAllOtherSessions(
        user.sub,
        body.currentSessionId,
      );
    } else {
      // No current session ID provided — terminate ALL sessions
      await this.securityService.terminateAllSessions(user.sub);
    }

    return { success: true };
  }

  /**
   * Get all user profiles with roles for the current tenant
   */
  @Get('profiles-with-roles')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.OWNER)
  @ApiOperation({ summary: 'List all user profiles with roles for the tenant' })
  @ApiResponse({ status: 200, description: 'Profiles with roles returned' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden — insufficient role' })
  async getProfilesWithRoles(@CurrentUser() user: AuthenticatedUser) {
    if (!user.tenant_id) {
      throw new BadRequestException('Tenant ID not found in user context');
    }
    return this.usersService.getProfilesWithRoles(user.tenant_id);
  }

  // ==================== Preferences Endpoints ====================
  // NOTE: These must come BEFORE :id routes to avoid route conflicts

  /**
   * Get user's accessibility preferences
   */
  @Get('accessibility')
  @Roles(
    UserRole.ADMIN,
    UserRole.PRINCIPAL,
    UserRole.TEACHER,
    UserRole.PARENT,
    UserRole.STUDENT,
    UserRole.HOD,
    UserRole.NURSE,
    UserRole.COUNSELOR,
    UserRole.FINANCE,
    UserRole.EXAM_OFFICER,
    UserRole.OWNER,
  )
  @ApiOperation({ summary: 'Get accessibility preferences' })
  @ApiResponse({ status: 200, description: 'Accessibility preferences returned' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  getAccessibilityPreferences(@CurrentUser() _user: AuthenticatedUser) {
    // Return default accessibility preferences if not set
    return {
      high_contrast: false,
      reduce_motion: false,
      large_text: false,
      screen_reader_optimized: false,
    };
  }

  /**
   * Update user's accessibility preferences
   */
  @Post('accessibility')
  @Roles(
    UserRole.ADMIN,
    UserRole.PRINCIPAL,
    UserRole.TEACHER,
    UserRole.PARENT,
    UserRole.STUDENT,
    UserRole.HOD,
    UserRole.NURSE,
    UserRole.COUNSELOR,
    UserRole.FINANCE,
    UserRole.EXAM_OFFICER,
    UserRole.OWNER,
  )
  @ApiOperation({ summary: 'Update accessibility preferences' })
  @ApiResponse({ status: 201, description: 'Accessibility preferences updated' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  updateAccessibilityPreferences(
    @CurrentUser() user: AuthenticatedUser,
    @Body() data: UpdateAccessibilityPreferencesDto,
  ) {
    // For now, return the received data as if it was saved
    return {
      high_contrast: data.high_contrast ?? false,
      reduce_motion: data.reduce_motion ?? false,
      large_text: data.large_text ?? false,
      screen_reader_optimized: data.screen_reader_optimized ?? false,
    };
  }

  // ==================== Admin User Management ====================

  @Post()
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Create a new user profile' })
  @ApiResponse({ status: 201, description: 'User created' })
  @ApiResponse({ status: 400, description: 'Validation error' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden — insufficient role' })
  create(@CurrentUser() user: AuthenticatedUser, @Body() data: CreateUserDto) {
    const tenantId = user.tenant_id ?? '';
    return this.usersService.create(tenantId, data as unknown as Prisma.profilesUncheckedCreateInput);
  }

  @Get()
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  @ApiOperation({ summary: 'List all users' })
  @ApiResponse({ status: 200, description: 'List of users returned' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden — insufficient role' })
  findAll(@CurrentUser() user: AuthenticatedUser) {
    const tenantId = user.tenant_id ?? '';
    return this.usersService.findAll(tenantId);
  }

  // NOTE: Dynamic :id routes must come AFTER static routes like 'accessibility'

  @Get(':id')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.OWNER)
  @ApiOperation({ summary: 'Get a user by ID' })
  @ApiParam({ name: 'id', description: 'User UUID' })
  @ApiResponse({ status: 200, description: 'User returned' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden — insufficient role' })
  findOne(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string) {
    const tenantId = user.tenant_id ?? '';
    return this.usersService.findOne(tenantId, id);
  }

  /**
   * Get user's locale preference
   */
  @Get(':id/locale-preference')
  @Roles(
    UserRole.ADMIN,
    UserRole.PRINCIPAL,
    UserRole.TEACHER,
    UserRole.PARENT,
    UserRole.STUDENT,
    UserRole.HOD,
    UserRole.NURSE,
    UserRole.COUNSELOR,
    UserRole.FINANCE,
    UserRole.EXAM_OFFICER,
    UserRole.OWNER,
  )
  @ApiOperation({ summary: 'Get locale preference for a user' })
  @ApiParam({ name: 'id', description: 'User UUID' })
  @ApiResponse({ status: 200, description: 'Locale preference returned' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  getLocalePreference(@Param('id', ParseUUIDPipe) _id: string) {
    // Return default locale preference
    return {
      locale: 'en',
      timezone: 'Africa/Nairobi',
    };
  }

  @Patch(':id')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.OWNER)
  @ApiOperation({ summary: 'Update a user by ID' })
  @ApiParam({ name: 'id', description: 'User UUID' })
  @ApiResponse({ status: 200, description: 'User updated' })
  @ApiResponse({ status: 400, description: 'Validation error' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden — insufficient role' })
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() data: UpdateUserDto,
  ) {
    const tenantId = user.tenant_id ?? '';
    return this.usersService.update(tenantId, id, data as unknown as Prisma.profilesUpdateInput);
  }

  @Delete(':id')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Delete a user by ID' })
  @ApiParam({ name: 'id', description: 'User UUID' })
  @ApiResponse({ status: 200, description: 'User deleted' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden — insufficient role' })
  remove(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string) {
    const tenantId = user.tenant_id ?? '';
    return this.usersService.remove(tenantId, id);
  }
}
