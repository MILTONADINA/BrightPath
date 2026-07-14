import { Controller, Get, Req, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { AdminCostMetricsService } from './admin-cost-metrics.service';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';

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
  costMetrics(@Req() req: AuthenticatedRequest) {
    return this.service.costMetrics(req.user.sub);
  }
}
