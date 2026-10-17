import {
  Controller,
  Put,
  Body,
  Param,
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
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { CurrentUser } from '../auth/current-user.decorator';
import { UsersService } from './users.service';
import { UpdateProfileAdminDto } from './dto/update-profile-admin.dto';
import type { RoleScopedRequest } from '../auth/roles.guard';
import {
  USER_ADMIN_ROLES,
  type UsersAdminPrincipal,
} from './users-admin.roles';

/**
 * Admin profile-edit surface (PUT /profiles/:id), consumed by the portal's
 * EditUserRoleDialog. Delegates to UsersService.update, which verifies the
 * target profile belongs to the caller's tenant before writing.
 */
@ApiTags('Users')
@ApiBearerAuth('supabase-jwt')
@Controller('profiles')
@UseGuards(SupabaseGuard, RolesGuard)
export class ProfilesController {
  constructor(private readonly usersService: UsersService) {}

  @Put(':id')
  @Roles(...USER_ADMIN_ROLES)
  @ApiOperation({ summary: "Update a user's profile (tenant-scoped)" })
  @ApiParam({ name: 'id', description: 'Profile UUID' })
  @ApiResponse({ status: 200, description: 'Profile updated' })
  @ApiResponse({ status: 400, description: 'Validation error' })
  @ApiResponse({ status: 403, description: 'Forbidden — insufficient role' })
  @ApiResponse({ status: 404, description: 'Profile not found in tenant' })
  update(
    @CurrentUser() user: UsersAdminPrincipal,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateProfileAdminDto,
    @Request() req?: RoleScopedRequest,
  ) {
    if (!user.tenant_id) {
      throw new BadRequestException('Tenant ID not found in user context');
    }
    // Strip tenant_id from the body — tenant scope comes from the JWT only.
    const { tenant_id: _ignored, ...data } = dto;
    return this.usersService.update(
      user.tenant_id,
      id,
      data,
      req?.organizationScope,
    );
  }
}
