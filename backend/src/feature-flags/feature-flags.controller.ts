import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiParam,
} from '@nestjs/swagger';
import { Request } from 'express';
import { FeatureFlagsService } from './feature-flags.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { SkipRoles } from '../auth/skip-roles.decorator';
import {
  CreateFeatureFlagDto,
  UpdateFeatureFlagDto,
  SetTenantOverrideDto,
} from './dto';

@ApiTags('Feature Flags')
@ApiBearerAuth('supabase-jwt')
@Controller('feature-flags')
@UseGuards(SupabaseGuard, RolesGuard)
export class FeatureFlagsController {
  constructor(private readonly featureFlagsService: FeatureFlagsService) {}

  // =========================================================================
  // Read endpoints (any authenticated user)
  // =========================================================================

  @Get()
  @SkipRoles() // Any authenticated user can read feature flags for their tenant
  @ApiOperation({
    summary: 'List all feature flags for the current tenant',
    description:
      'Returns all feature flags with tenant-specific overrides applied. ' +
      'Non-admin users see flags resolved for their tenant.',
  })
  @ApiResponse({ status: 200, description: 'List of feature flags' })
  async getAllFlags(@Req() req: Request) {
    const tenantId = req.user?.tenant_id;
    return this.featureFlagsService.getAllFlags(tenantId);
  }

  // =========================================================================
  // Admin endpoints (platform admin only)
  // =========================================================================

  @Post()
  @ApiOperation({ summary: 'Create a new feature flag (platform admin)' })
  @ApiResponse({ status: 201, description: 'Feature flag created' })
  @ApiResponse({ status: 409, description: 'Flag key already exists' })
  @Roles(UserRole.PLATFORM_ADMIN)
  async createFlag(@Body() dto: CreateFeatureFlagDto) {
    return this.featureFlagsService.createFlag(dto);
  }

  @Patch(':key')
  @ApiOperation({ summary: 'Update a feature flag default (platform admin)' })
  @ApiParam({ name: 'key', description: 'Feature flag key (kebab-case)' })
  @ApiResponse({ status: 200, description: 'Feature flag updated' })
  @ApiResponse({ status: 404, description: 'Flag not found' })
  @Roles(UserRole.PLATFORM_ADMIN)
  async updateFlag(
    @Param('key') key: string,
    @Body() dto: UpdateFeatureFlagDto,
  ) {
    return this.featureFlagsService.setFlag(key, dto);
  }

  @Post(':key/override')
  @ApiOperation({
    summary: 'Set per-tenant override (platform admin)',
    description:
      'Creates or updates a per-tenant feature flag override. ' +
      'If tenant_id is omitted in the body, the requesting user\'s tenant is used.',
  })
  @ApiParam({ name: 'key', description: 'Feature flag key' })
  @ApiResponse({ status: 200, description: 'Override set' })
  @ApiResponse({ status: 404, description: 'Flag not found' })
  @Roles(UserRole.PLATFORM_ADMIN, UserRole.ADMIN, UserRole.OWNER)
  async setOverride(
    @Param('key') key: string,
    @Body() dto: SetTenantOverrideDto,
    @Req() req: Request,
  ) {
    const tenantId = dto.tenant_id ?? req.user?.tenant_id;
    if (!tenantId) {
      return { error: 'No tenant_id available' };
    }
    return this.featureFlagsService.setTenantOverride(
      tenantId,
      key,
      dto.enabled,
    );
  }

  @Delete(':key/override')
  @ApiOperation({
    summary: 'Remove per-tenant override (platform admin)',
    description: 'Removes the tenant override so the global default applies.',
  })
  @ApiParam({ name: 'key', description: 'Feature flag key' })
  @ApiResponse({ status: 200, description: 'Override removed' })
  @ApiResponse({ status: 404, description: 'Override not found' })
  @Roles(UserRole.PLATFORM_ADMIN, UserRole.ADMIN, UserRole.OWNER)
  async removeOverride(@Param('key') key: string, @Req() req: Request) {
    const tenantId = req.user?.tenant_id;
    if (!tenantId) {
      return { error: 'No tenant_id available' };
    }
    return this.featureFlagsService.removeOverride(tenantId, key);
  }
}
