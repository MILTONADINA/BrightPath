import { Controller, Get, UseGuards } from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { OrganizationSettingsReadService } from './organization-settings-read.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { SkipRoles } from '../auth/skip-roles.decorator';
import { CurrentUser } from '../auth/current-user.decorator';
import { AuthUser } from '../auth/authenticated-request.interface';

/**
 * Self-scoped org settings reads consumed across onboarding and the settings
 * pages (config envelope, subscription tier, primary school id, school
 * settings). @SkipRoles mirrors the sibling tenant-derived config reads
 * (config/detailed, tier/details): the tenant is resolved from the JWT, so a
 * caller can only ever read their own tenant.
 */
@ApiTags('Organization')
@ApiBearerAuth('supabase-jwt')
@Controller('organization')
@UseGuards(SupabaseGuard, RolesGuard)
export class OrganizationSettingsController {
  constructor(private readonly service: OrganizationSettingsReadService) {}

  @SkipRoles()
  @Get('config')
  @ApiOperation({ summary: "Get the caller tenant's flat config" })
  @ApiResponse({ status: 200, description: 'Config returned successfully' })
  getConfig(@CurrentUser() user: AuthUser) {
    return this.service.getConfig(user.sub, user.tenant_id);
  }

  @SkipRoles()
  @Get('tier')
  @ApiOperation({ summary: "Get the caller tenant's subscription tier" })
  @ApiResponse({ status: 200, description: 'Tier returned successfully' })
  getTier(@CurrentUser() user: AuthUser) {
    return this.service.getTier(user.sub, user.tenant_id);
  }

  @SkipRoles()
  @Get('school')
  @ApiOperation({ summary: "Get the caller tenant's primary school id" })
  @ApiResponse({ status: 200, description: 'School id returned successfully' })
  getSchoolId(@CurrentUser() user: AuthUser) {
    return this.service.getSchoolId(user.sub, user.tenant_id);
  }

  @SkipRoles()
  @Get('settings')
  @ApiOperation({ summary: "Get the caller tenant's school settings" })
  @ApiResponse({ status: 200, description: 'Settings returned successfully' })
  getSettings(@CurrentUser() user: AuthUser) {
    return this.service.getSettings(user.sub, user.tenant_id);
  }
}
