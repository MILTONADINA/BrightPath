import { Controller, Post, Body, UseGuards, Req } from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { GradesGradingService } from './grades-grading.service';
import { SaveScaleSettingsDto } from './dto/save-scale-settings.dto';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { requireTenantId } from './grades-require-tenant.helper';
import { assertTenantWideOrganizationScope } from '../common/organization-scope.helper';

/**
 * Grades Scale Controller
 * Persists the tenant's letter-grade scale (grade boundaries + points).
 * Split into its own file to keep the workflow controller under the limit.
 */
@ApiTags('Grades')
@ApiBearerAuth('supabase-jwt')
@Controller('grades')
@UseGuards(SupabaseGuard, RolesGuard)
export class GradesScaleController {
  constructor(private readonly grading: GradesGradingService) {}

  @Post('scale-settings')
  @Roles(UserRole.ADMIN, UserRole.SCHOOL_ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Save the tenant grade scale settings' })
  @ApiResponse({ status: 201, description: 'Grade scale saved' })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  saveScaleSettings(
    @Body() dto: SaveScaleSettingsDto,
    @Req() req: RoleScopedRequest,
  ) {
    assertTenantWideOrganizationScope(
      req.organizationScope,
      'Tenant-wide authority is required to configure the grade scale',
    );
    // tenant_id from the caller's JWT — never the request body.
    return this.grading.saveScaleSettings(
      dto.settings,
      requireTenantId(req.user.tenant_id),
    );
  }
}
