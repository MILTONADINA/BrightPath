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
  Request,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiParam,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { UsersService } from './users.service';
import { UsersRolesService } from './users-roles.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { SkipRoles } from '../auth/skip-roles.decorator';
import { CurrentUser } from '../auth/current-user.decorator';
import { CreateUserDto, UpdateUserDto } from './dto/create-user.dto';
import type { RoleScopedRequest } from '../auth/roles.guard';
import {
  USER_ADMIN_ROLES,
  USER_DIRECTORY_ROLES,
  type UsersAdminPrincipal,
} from './users-admin.roles';
import { requireTenantId } from '../common/require-tenant-id';
@ApiTags('Users')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('users')
@UseGuards(SupabaseGuard, RolesGuard)
export class UsersAdminController {
  constructor(
    private readonly usersService: UsersService,
    private readonly usersRolesService: UsersRolesService,
  ) {}
  @Get('profiles-with-roles')
  @Roles(...USER_ADMIN_ROLES)
  @ApiOperation({ summary: 'List all user profiles with roles for the tenant' })
  @ApiResponse({ status: 200, description: 'Profiles with roles returned' })
  @ApiResponse({ status: 403, description: 'Forbidden — insufficient role' })
  async getProfilesWithRoles(
    @CurrentUser() user: UsersAdminPrincipal,
    @Request() req?: RoleScopedRequest,
  ) {
    if (!user.tenant_id) {
      throw new BadRequestException('Tenant ID not found in user context');
    }
    return this.usersService.getProfilesWithRoles(
      user.tenant_id,
      req?.organizationScope,
    );
  }
  @Post()
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Create a new user profile' })
  @ApiResponse({ status: 201, description: 'User created' })
  @ApiResponse({ status: 400, description: 'Validation error' })
  @ApiResponse({ status: 403, description: 'Forbidden — insufficient role' })
  create(
    @CurrentUser() user: UsersAdminPrincipal,
    @Body() data: CreateUserDto,
  ) {
    return this.usersService.create(requireTenantId(user.tenant_id), data);
  }
  @Get()
  @Roles(...USER_DIRECTORY_ROLES)
  @ApiOperation({ summary: 'List all users' })
  @ApiResponse({ status: 200, description: 'List of users returned' })
  @ApiResponse({ status: 403, description: 'Forbidden — insufficient role' })
  findAll(
    @CurrentUser() user: UsersAdminPrincipal,
    @Request() req?: RoleScopedRequest,
  ) {
    const tenantId = requireTenantId(user.tenant_id);
    return this.usersService.findAll(tenantId, req?.organizationScope);
  }
  @Get(':id/roles')
  @SkipRoles()
  @ApiOperation({ summary: "Get the caller's own roles" })
  getUserRoles(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: UsersAdminPrincipal,
  ) {
    return this.usersRolesService.getUserRoles(id, user.sub, user.tenant_id);
  }
  @Get(':id')
  @Roles(...USER_ADMIN_ROLES)
  @ApiOperation({ summary: 'Get a user by ID' })
  @ApiParam({ name: 'id', description: 'User UUID' })
  @ApiResponse({ status: 200, description: 'User returned' })
  @ApiResponse({ status: 403, description: 'Forbidden — insufficient role' })
  findOne(
    @CurrentUser() user: UsersAdminPrincipal,
    @Param('id', ParseUUIDPipe) id: string,
    @Request() req?: RoleScopedRequest,
  ) {
    const tenantId = requireTenantId(user.tenant_id);
    return this.usersService.findOne(tenantId, id, req?.organizationScope);
  }

  @Patch(':id')
  @Roles(...USER_ADMIN_ROLES)
  @ApiOperation({ summary: 'Update a user by ID' })
  @ApiParam({ name: 'id', description: 'User UUID' })
  @ApiResponse({ status: 200, description: 'User updated' })
  @ApiResponse({ status: 400, description: 'Validation error' })
  @ApiResponse({ status: 403, description: 'Forbidden — insufficient role' })
  update(
    @CurrentUser() user: UsersAdminPrincipal,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() data: UpdateUserDto,
    @Request() req?: RoleScopedRequest,
  ) {
    const tenantId = requireTenantId(user.tenant_id);
    return this.usersService.update(tenantId, id, data, req?.organizationScope);
  }

  @Delete(':id')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Delete a user by ID' })
  @ApiParam({ name: 'id', description: 'User UUID' })
  @ApiResponse({ status: 200, description: 'User deleted' })
  @ApiResponse({ status: 403, description: 'Forbidden — insufficient role' })
  remove(
    @CurrentUser() user: UsersAdminPrincipal,
    @Param('id', ParseUUIDPipe) id: string,
    @Request() req?: RoleScopedRequest,
  ) {
    const tenantId = requireTenantId(user.tenant_id);
    return this.usersService.remove(
      tenantId,
      id,
      user.sub,
      req?.organizationScope,
    );
  }
}
