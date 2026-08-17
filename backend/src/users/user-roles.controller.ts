import {
  Controller,
  Get,
  Post,
  Put,
  Body,
  Param,
  UseGuards,
  ParseUUIDPipe,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiParam,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { CurrentUser } from '../auth/current-user.decorator';
import { UsersRolesAdminService } from './users-roles-admin.service';
import {
  AssignUserRoleDto,
  SetUserRolesDto,
  UpdateUserAccountDto,
} from './dto/user-roles.dto';
import { RecentReauthGuard } from '../auth/recent-reauth.guard';

interface AuthenticatedUser {
  sub: string;
  tenant_id?: string;
}

/**
 * Admin user/role management surface consumed by the portal:
 *   POST   /user-roles          (staff import — assign one role)
 *   GET    /user-roles/:id      (ManageRolesDialog — list a user's roles)
 *   PUT    /user-roles/:id      (Edit/Manage dialogs — replace the role set)
 *
 * Every operation is tenant-scoped to the caller's JWT tenant; the role-bearing
 * routes are restricted to tenant administrators.
 */
@ApiTags('User Roles')
@ApiBearerAuth('supabase-jwt')
@Controller('user-roles')
@UseGuards(SupabaseGuard, RolesGuard)
export class UserRolesController {
  constructor(private readonly rolesService: UsersRolesAdminService) {}

  @Post()
  @UseGuards(RecentReauthGuard)
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.OWNER)
  @ApiOperation({ summary: 'Assign a single role to a user (tenant-scoped)' })
  @ApiResponse({ status: 201, description: 'Role assigned' })
  @ApiResponse({ status: 400, description: 'Invalid role' })
  @ApiResponse({
    status: 401,
    description: 'Recent re-authentication required',
  })
  @ApiResponse({ status: 403, description: 'Forbidden — insufficient role' })
  assignRole(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: AssignUserRoleDto,
  ) {
    return this.rolesService.assignRole(
      dto.user_id,
      dto.role,
      user.tenant_id,
      user.sub,
    );
  }

  // Static route — MUST precede @Get(':id') so 'all' isn't parsed as a UUID.
  @Get('all')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.OWNER)
  @ApiOperation({ summary: 'List the roles assignable within the platform' })
  @ApiResponse({ status: 200, description: 'Assignable role identifiers' })
  @ApiResponse({ status: 403, description: 'Forbidden — insufficient role' })
  listAssignableRoles() {
    return this.rolesService.listAssignableRoles();
  }

  @Get(':id')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.OWNER)
  @ApiOperation({ summary: "List a user's roles (tenant-scoped)" })
  @ApiParam({ name: 'id', description: 'User UUID' })
  @ApiResponse({ status: 200, description: 'Roles returned' })
  @ApiResponse({ status: 403, description: 'Forbidden — insufficient role' })
  listRoles(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.rolesService.listRoles(id, user.tenant_id);
  }

  @Put(':id/account')
  @UseGuards(RecentReauthGuard)
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.OWNER)
  @ApiOperation({ summary: "Atomically update a user's profile and roles" })
  @ApiParam({ name: 'id', description: 'User UUID' })
  @ApiResponse({ status: 200, description: 'Profile and roles updated' })
  @ApiResponse({
    status: 401,
    description: 'Recent re-authentication required',
  })
  @ApiResponse({ status: 403, description: 'Forbidden role change' })
  updateAccount(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateUserAccountDto,
  ) {
    const { roles, full_name, email, phone } = dto;
    return this.rolesService.updateUserAccount(
      id,
      roles,
      { full_name, email, phone },
      user.tenant_id,
      user.sub,
    );
  }

  @Put(':id')
  @UseGuards(RecentReauthGuard)
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.OWNER)
  @ApiOperation({ summary: "Replace a user's full role set (tenant-scoped)" })
  @ApiParam({ name: 'id', description: 'User UUID' })
  @ApiResponse({ status: 200, description: 'Roles updated' })
  @ApiResponse({ status: 400, description: 'Invalid role in set' })
  @ApiResponse({
    status: 401,
    description: 'Recent re-authentication required',
  })
  @ApiResponse({ status: 403, description: 'Forbidden — insufficient role' })
  setRoles(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: SetUserRolesDto,
  ) {
    return this.rolesService.setRoles(id, dto.roles, user.tenant_id, user.sub);
  }
}
