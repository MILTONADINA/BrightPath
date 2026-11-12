import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  UseGuards,
  ParseUUIDPipe,
  BadRequestException,
  Query,
  Request,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiOkResponse,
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
import { UpdateUserDto } from './dto/create-user.dto';
import { ListUsersQueryDto } from './dto/list-users-query.dto';
import { UserDirectoryPageResponseDto } from './dto/user-directory-page-response.dto';
import type { RoleScopedRequest } from '../auth/roles.guard';
import {
  USER_ADMIN_ROLES,
  USER_DIRECTORY_ROLES,
  type UsersAdminPrincipal,
} from './users-admin.roles';
import { requireTenantId } from '../common/require-tenant-id';
import { operationDisabled } from '../identity/identity-requirement-gate';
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
  /**
   * O-21-2 (DECIDED 2026-10-09): POST /users is a role-string account path and
   * is denied before any read or write (404 RELEASE.OPERATION.DISABLED). An
   * account is created only by accepting an identity invitation (FR-019).
   */
  @Post()
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Disabled: create user profile (O-21-2)' })
  @ApiResponse({
    status: 404,
    description: 'Disabled operation (O-21-2): RELEASE.OPERATION.DISABLED',
  })
  @ApiResponse({ status: 403, description: 'Forbidden — insufficient role' })
  create(): never {
    throw operationDisabled();
  }
  @Get()
  @Roles(...USER_DIRECTORY_ROLES)
  @ApiOperation({ summary: 'List all users' })
  @ApiOkResponse({ type: UserDirectoryPageResponseDto })
  @ApiResponse({ status: 403, description: 'Forbidden — insufficient role' })
  findAll(
    @CurrentUser() user: UsersAdminPrincipal,
    @Request() req?: RoleScopedRequest,
    @Query() query?: ListUsersQueryDto,
  ) {
    const tenantId = requireTenantId(user.tenant_id);
    return this.usersService.findAll(tenantId, req?.organizationScope, query);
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
}
