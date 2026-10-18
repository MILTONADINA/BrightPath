import {
  BadRequestException,
  Controller,
  Get,
  Query,
  Request,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../auth/current-user.decorator';
import { Roles, UserRole } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import { ProfileRolePageQueryDto } from './dto/profile-role-page.dto';
import { UsersProfileService } from './users-profile.service';
import type { RoleScopedRequest } from '../auth/roles.guard';

interface AuthenticatedUser {
  tenant_id?: string;
}

@ApiTags('Users')
@ApiBearerAuth('supabase-jwt')
@Controller('users')
@UseGuards(SupabaseGuard, RolesGuard)
export class UsersProfilePagesController {
  constructor(private readonly profiles: UsersProfileService) {}

  @Get('profiles-with-roles/page')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.OWNER)
  @ApiOperation({
    summary: 'Search a keyset page of tenant profiles with roles',
  })
  list(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: ProfileRolePageQueryDto,
    @Request() req?: RoleScopedRequest,
  ) {
    if (!user.tenant_id) {
      throw new BadRequestException('Tenant ID not found in user context');
    }
    return this.profiles.getProfilesWithRolesPage(
      user.tenant_id,
      query,
      req?.organizationScope,
    );
  }
}
