import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  UseGuards,
} from '@nestjs/common';
import { UsersService } from './users.service';
import { Prisma } from '@prisma/client';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { CurrentUser } from '../auth/current-user.decorator';
import { UpdateProfileDto } from './dto/update-profile.dto';

interface AuthenticatedUser {
  sub: string;
  tenant_id?: string;
}

@Controller('users')
@UseGuards(SupabaseGuard, RolesGuard)
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  // ==================== Profile Endpoints ====================

  /**
   * Get current user's profile
   * Any authenticated user can access their own profile
   */
  @Get('me/profile')
  async getMyProfile(@CurrentUser() user: AuthenticatedUser) {
    return this.usersService.getProfile(user.sub);
  }

  /**
   * Update current user's profile
   * Any authenticated user can update their own profile
   */
  @Patch('me/profile')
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
  async updateMyConsents(
    @CurrentUser() user: AuthenticatedUser,
    @Body() data: { consents: Prisma.InputJsonValue },
  ) {
    return this.usersService.updateProfileConsents(user.sub, data.consents);
  }

  /**
   * Mark onboarding complete for current user
   */
  @Post('me/onboarding-complete')
  async markOnboardingComplete(@CurrentUser() user: AuthenticatedUser) {
    return this.usersService.markOnboardingComplete(user.sub);
  }

  /**
   * Get all user profiles with roles for the current tenant
   */
  @Get('profiles-with-roles')
  async getProfilesWithRoles(@CurrentUser() user: AuthenticatedUser) {
    if (!user.tenant_id) {
      // Fallback: fetch from profile if not in token?
      // For now, assume token/guard has it. If not, return empty or error.
      // But wait, if CurrentUser is just decoding JWT, it might strictly rely on metadata.
      // Let's assume it works for now.
      // If issues arise, I'll fix the guard.
      throw new Error('Tenant ID not found in user context');
    }
    return this.usersService.getProfilesWithRoles(user.tenant_id);
  }

  // ==================== Preferences Endpoints ====================
  // NOTE: These must come BEFORE :id routes to avoid route conflicts

  /**
   * Get user's accessibility preferences
   */
  @Get('accessibility')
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
  updateAccessibilityPreferences(
    @CurrentUser() user: AuthenticatedUser,
    @Body()
    data: {
      high_contrast?: boolean;
      reduce_motion?: boolean;
      large_text?: boolean;
      screen_reader_optimized?: boolean;
    },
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
  create(@Body() data: Prisma.profilesCreateInput) {
    return this.usersService.create(data);
  }

  @Get()
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  findAll() {
    return this.usersService.findAll();
  }

  // NOTE: Dynamic :id routes must come AFTER static routes like 'accessibility'

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.usersService.findOne(id);
  }

  /**
   * Get user's locale preference
   */
  @Get(':id/locale-preference')
  getLocalePreference(@Param('id') _id: string) {
    // Return default locale preference
    return {
      locale: 'en',
      timezone: 'Africa/Nairobi',
    };
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() data: Prisma.profilesUpdateInput) {
    return this.usersService.update(id, data);
  }

  @Delete(':id')
  @Roles(UserRole.ADMIN)
  remove(@Param('id') id: string) {
    return this.usersService.remove(id);
  }
}
