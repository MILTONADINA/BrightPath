import {
  Controller,
  Patch,
  Post,
  Body,
  Param,
  ParseUUIDPipe,
  UseGuards,
  BadRequestException,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiParam,
} from '@nestjs/swagger';
import { OrganizationFeatureFlagsService } from './organization-feature-flags.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { CurrentUser } from '../auth/current-user.decorator';
import { AuthUser } from '../auth/authenticated-request.interface';
import { ToggleFeatureFlagDto } from './dto/toggle-feature-flag.dto';
import { OrganizationCreateFeatureFlagDto } from './dto/create-feature-flag.dto';
import { OrganizationTenantRootGuard } from './organization-tenant-root.guard';

/**
 * Per-tenant feature-flag override writes for the caller's tenant. Kept in its
 * own controller to stay within the 150-line controller god-file limit. The
 * tenant is always derived from the JWT; a tenant-root ADMIN/OWNER may toggle
 * overrides for their own tenant only.
 */
@ApiTags('Organization')
@ApiBearerAuth('supabase-jwt')
@Controller('organization')
@UseGuards(SupabaseGuard, RolesGuard, OrganizationTenantRootGuard)
export class OrganizationFeatureFlagsController {
  constructor(private readonly featureFlags: OrganizationFeatureFlagsService) {}

  @Post('feature-flags')
  @Roles(UserRole.ADMIN, UserRole.OWNER)
  @ApiOperation({
    summary: 'Create (upsert) a per-tenant feature-flag override',
  })
  @ApiResponse({ status: 201, description: 'Override created successfully' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden - insufficient role' })
  @ApiResponse({ status: 404, description: 'Feature flag not found' })
  createFlag(
    @CurrentUser() user: AuthUser,
    @Body() dto: OrganizationCreateFeatureFlagDto,
  ) {
    if (!user.tenant_id) {
      throw new BadRequestException('Tenant ID required');
    }
    return this.featureFlags.createTenantFlag(
      user.tenant_id,
      dto.feature_key,
      dto.is_enabled,
    );
  }

  @Patch('feature-flags/:key')
  @Roles(UserRole.ADMIN, UserRole.OWNER)
  @ApiOperation({
    summary: 'Set a per-tenant feature-flag override by flag key',
  })
  @ApiParam({ name: 'key', description: 'Feature flag key (kebab-case)' })
  @ApiResponse({ status: 200, description: 'Override set successfully' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden - insufficient role' })
  @ApiResponse({ status: 404, description: 'Feature flag not found' })
  setOverrideByKey(
    @CurrentUser() user: AuthUser,
    @Param('key') key: string,
    @Body() dto: ToggleFeatureFlagDto,
  ) {
    if (!user.tenant_id) {
      throw new BadRequestException('Tenant ID required');
    }
    return this.featureFlags.setOverrideByKey(
      user.tenant_id,
      key,
      dto.isEnabled,
    );
  }

  @Patch('feature-flags/:id/toggle')
  @Roles(UserRole.ADMIN, UserRole.OWNER)
  @ApiOperation({
    summary: 'Toggle a per-tenant feature-flag override by flag id',
  })
  @ApiParam({ name: 'id', description: 'Feature flag row id (uuid)' })
  @ApiResponse({ status: 200, description: 'Override toggled successfully' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden - insufficient role' })
  @ApiResponse({ status: 404, description: 'Feature flag not found' })
  toggleById(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ToggleFeatureFlagDto,
  ) {
    if (!user.tenant_id) {
      throw new BadRequestException('Tenant ID required');
    }
    return this.featureFlags.setOverrideById(user.tenant_id, id, dto.isEnabled);
  }
}
