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

  // ==================== Admin User Management ====================

  @Post()
  @Roles(UserRole.ADMIN)
  create(@Body() data: Prisma.public_usersCreateInput) {
    return this.usersService.create(data);
  }

  @Get()
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  findAll() {
    return this.usersService.findAll();
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.usersService.findOne(id);
  }

  @Patch(':id')
  update(
    @Param('id') id: string,
    @Body() data: Prisma.public_usersUpdateInput,
  ) {
    return this.usersService.update(id, data);
  }

  @Delete(':id')
  @Roles(UserRole.ADMIN)
  remove(@Param('id') id: string) {
    return this.usersService.remove(id);
  }
}
