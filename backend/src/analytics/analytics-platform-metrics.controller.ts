import {
  Controller,
  Get,
  ParseUUIDPipe,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { CurrentUser } from '../auth/current-user.decorator';
import { Roles, UserRole } from '../auth/roles.decorator';
import { RoleScopedRequest, RolesGuard } from '../auth/roles.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import { StatsService } from './stats.service';

@ApiTags('Analytics')
@ApiBearerAuth('supabase-jwt')
@Controller('analytics')
@UseGuards(SupabaseGuard, RolesGuard)
export class AnalyticsPlatformMetricsController {
  constructor(private readonly statsService: StatsService) {}

  @Get('system/health')
  @ApiOperation({ summary: 'Fetch system health metrics' })
  @ApiResponse({ status: 200, description: 'Success' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  // Platform-wide infra metrics cover the shared multi-tenant data model, so
  // school administrators must not receive them.
  @Roles(UserRole.PLATFORM_ADMIN)
  fetchSystemHealthMetrics() {
    return this.statsService.fetchSystemHealthMetrics();
  }

  @Get('performance/metrics')
  @ApiOperation({ summary: 'Fetch performance metrics' })
  @ApiResponse({ status: 200, description: 'Success' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @Roles(UserRole.PLATFORM_ADMIN)
  fetchPerformanceMetrics() {
    return this.statsService.fetchPerformanceMetrics();
  }

  @Get('network/analytics')
  @ApiOperation({ summary: 'Get network analytics' })
  @ApiResponse({ status: 200, description: 'Success' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @Roles(
    UserRole.PLATFORM_ADMIN,
    UserRole.OWNER,
    UserRole.SCHOOL_OWNER,
    UserRole.ORG_ADMIN,
  )
  getNetworkAnalytics(
    @CurrentUser() user: { sub: string },
    @Query('organizationId', ParseUUIDPipe) organizationId: string,
    @Req() req: RoleScopedRequest,
  ) {
    return this.statsService.getNetworkAnalytics(user.sub, organizationId, {
      tenantId: req.user.tenant_id,
      authorizedRoleRows: req.authorizedRoleRows ?? [],
    });
  }
}
