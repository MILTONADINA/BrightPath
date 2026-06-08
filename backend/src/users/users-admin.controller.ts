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
import { UsersRolesService } from './users-roles.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { SkipRoles } from '../auth/skip-roles.decorator';
import { CurrentUser } from '../auth/current-user.decorator';
import { CreateUserDto, UpdateUserDto } from './dto/create-user.dto';

interface AuthenticatedUser {
  sub: string;
  tenant_id?: string;
}

@ApiTags('Users')
@ApiBearerAuth('supabase-jwt')
@Controller('users')
@UseGuards(SupabaseGuard, RolesGuard)
export class UsersAdminController {
  constructor(
    private readonly usersService: UsersService,
    private readonly usersRolesService: UsersRolesService,
  ) {}

  // ==================== Admin User Management ====================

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

  @Post()
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Create a new user profile' })
  @ApiResponse({ status: 201, description: 'User created' })
  @ApiResponse({ status: 400, description: 'Validation error' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden — insufficient role' })
  create(@CurrentUser() user: AuthenticatedUser, @Body() data: CreateUserDto) {
    const tenantId = user.tenant_id ?? '';
    return this.usersService.create(
      tenantId,
      data as unknown as Prisma.profilesUncheckedCreateInput,
    );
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

  // Self-lookups for the portal's useRoleHierarchy hook (always queries self).
  // @SkipRoles: auth only, any role (role info not sensitive); paths deeper than
  // ':id' so they don't shadow the single-segment routes below.
  @Get(':id/roles')
  @SkipRoles()
  @ApiOperation({ summary: "Get a user's roles (self-lookup)" })
  getUserRoles(@Param('id', ParseUUIDPipe) id: string) {
    return this.usersRolesService.getUserRoles(id);
  }

  @Get(':id/max-role-level')
  @SkipRoles()
  @ApiOperation({ summary: "Get a user's max (inverted) role level" })
  getMaxRoleLevel(@Param('id', ParseUUIDPipe) id: string) {
    return this.usersRolesService.getMaxRoleLevel(id);
  }

  // NOTE: Dynamic :id routes must come AFTER static routes like 'profiles-with-roles'
  @Get(':id')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.OWNER)
  @ApiOperation({ summary: 'Get a user by ID' })
  @ApiParam({ name: 'id', description: 'User UUID' })
  @ApiResponse({ status: 200, description: 'User returned' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden — insufficient role' })
  findOne(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    const tenantId = user.tenant_id ?? '';
    return this.usersService.findOne(tenantId, id);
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
    return this.usersService.update(tenantId, id, data);
  }

  @Delete(':id')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Delete a user by ID' })
  @ApiParam({ name: 'id', description: 'User UUID' })
  @ApiResponse({ status: 200, description: 'User deleted' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden — insufficient role' })
  remove(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    const tenantId = user.tenant_id ?? '';
    return this.usersService.remove(tenantId, id);
  }
}
