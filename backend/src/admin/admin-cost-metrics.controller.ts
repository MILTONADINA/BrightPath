import { Controller, Get, Req, UseGuards } from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiOkResponse,
} from '@nestjs/swagger';
import { AdminCostMetricsService } from './admin-cost-metrics.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RoleScopedRequest, RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { assertTenantWideOrganizationScope } from '../common/organization-scope.helper';
import { AdminCostMetricsResponseDto } from './dto/admin-cost-metrics-response.dto';

/**
 * Per-tenant Supabase usage + estimated monthly cost for the admin Monitoring
 * page's "Cost" tab (portal fetchCostMetrics → GET /admin/cost-metrics).
 */
@ApiTags('Admin')
@ApiBearerAuth('supabase-jwt')
@Controller('admin')
@UseGuards(SupabaseGuard, RolesGuard)
export class AdminCostMetricsController {
  constructor(private readonly service: AdminCostMetricsService) {}

  @Get('cost-metrics')
  @Roles(UserRole.ADMIN, UserRole.SCHOOL_ADMIN, UserRole.PLATFORM_ADMIN)
  @ApiOperation({
    summary: 'Tenant Supabase usage and estimated monthly cost',
  })
  @ApiOkResponse({ type: AdminCostMetricsResponseDto })
  costMetrics(@Req() req: RoleScopedRequest) {
    // The figures combine tables that do not all carry organization_id (most
    // notably audit_logs), so this endpoint is deliberately tenant-global.
    // Only a route-authorizing role row with organization_id NULL may read it.
    assertTenantWideOrganizationScope(
      req.organizationScope,
      'Tenant-wide authority is required for cost metrics',
    );
    return this.service.costMetrics(req.user.tenant_id);
  }
}
