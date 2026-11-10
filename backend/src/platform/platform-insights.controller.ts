import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { PlatformInsightsService } from './platform-insights.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { SearchAuditLogsDto } from './dto/search-audit-logs.dto';
import { AuditDisclosureGuard, AuditDisclosureRoute } from '../audit/audit-disclosure.guard';
import * as PlatformDocs from './platform-exact-money-response-docs.decorator';

@ApiTags('Platform Admin')
@ApiBearerAuth('supabase-jwt')
@Controller('platform')
@UseGuards(SupabaseGuard, RolesGuard)
export class PlatformInsightsController {
  constructor(private readonly insights: PlatformInsightsService) {}

  @Get('dashboard/metrics')
  @ApiOperation({ summary: 'Get platform dashboard metrics' })
  @PlatformDocs.ApiPlatformDashboardMetricsResponse()
  @Roles(UserRole.PLATFORM_ADMIN)
  getDashboardMetrics() {
    return this.insights.getDashboardMetrics();
  }

  @Get('audit-logs/search')
  @ApiOperation({ summary: 'Search platform audit logs with filters' })
  @ApiResponse({ status: 200, description: 'Filtered audit log entries' })
  @Roles(UserRole.PLATFORM_ADMIN)
  @UseGuards(AuditDisclosureGuard)
  @AuditDisclosureRoute({ route: 'GET /platform/audit-logs/search', scope: 'platform' })
  searchAuditLogs(@Query() filters: SearchAuditLogsDto) {
    return this.insights.searchAuditLogs(filters);
  }

  @Get('changelog')
  @ApiOperation({ summary: 'Get platform changelog entries' })
  @ApiResponse({ status: 200, description: 'Changelog entries' })
  @Roles(UserRole.PLATFORM_ADMIN)
  getChangelog() {
    return this.insights.getChangelog();
  }

  @Get('onboarding-status')
  @ApiOperation({ summary: 'Get per-tenant onboarding status' })
  @ApiResponse({ status: 200, description: 'Tenant onboarding status list' })
  @Roles(UserRole.PLATFORM_ADMIN)
  getOnboardingStatus() {
    return this.insights.getOnboardingStatus();
  }

  @Get('custom-reports')
  @ApiOperation({ summary: 'List custom report definitions' })
  @ApiResponse({ status: 200, description: 'Custom report definitions' })
  @Roles(UserRole.PLATFORM_ADMIN)
  getCustomReports() {
    return this.insights.getCustomReports();
  }

  @Get('revenue/mrr')
  @ApiOperation({ summary: 'Get platform monthly recurring revenue' })
  @PlatformDocs.ApiPlatformMrrResponse()
  @Roles(UserRole.PLATFORM_ADMIN)
  getMrr() {
    return this.insights.getMrr();
  }
}
