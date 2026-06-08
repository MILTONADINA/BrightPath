import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { PlatformRevenueService } from './platform-revenue.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { DashboardTenantsQueryDto } from './dto/dashboard-tenants-query.dto';

/**
 * Cross-tenant platform revenue + dashboard analytics for the platform-admin
 * pages. Sibling of PlatformInsightsController (kept separate to stay within
 * god-file line limits). All routes are PLATFORM_ADMIN-only.
 */
@ApiTags('Platform Admin')
@ApiBearerAuth('supabase-jwt')
@Controller('platform')
@UseGuards(SupabaseGuard, RolesGuard)
export class PlatformRevenueController {
  constructor(private readonly revenue: PlatformRevenueService) {}

  @Get('dashboard/tenants')
  @ApiOperation({ summary: 'List tenants for the platform dashboard' })
  @ApiResponse({ status: 200, description: 'Tenant list with plan + counts' })
  @Roles(UserRole.PLATFORM_ADMIN)
  getDashboardTenants(@Query() query: DashboardTenantsQueryDto) {
    return this.revenue.getDashboardTenants(query.search);
  }

  @Get('dashboard/payment-issues')
  @ApiOperation({ summary: 'List tenants with payment/subscription issues' })
  @ApiResponse({ status: 200, description: 'Count + flagged tenants' })
  @Roles(UserRole.PLATFORM_ADMIN)
  getPaymentIssues() {
    return this.revenue.getPaymentIssues();
  }

  @Get('revenue/monthly')
  @ApiOperation({ summary: 'Monthly completed-payment revenue series' })
  @ApiResponse({ status: 200, description: 'Per-month revenue buckets' })
  @Roles(UserRole.PLATFORM_ADMIN)
  getMonthlyRevenue() {
    return this.revenue.getMonthlyRevenue();
  }

  @Get('revenue/by-plan')
  @ApiOperation({ summary: 'Revenue + subscribers grouped by plan' })
  @ApiResponse({ status: 200, description: 'Per-plan revenue breakdown' })
  @Roles(UserRole.PLATFORM_ADMIN)
  getRevenueByPlan() {
    return this.revenue.getRevenueByPlan();
  }

  @Get('revenue/by-country')
  @ApiOperation({ summary: 'Revenue + tenants grouped by country' })
  @ApiResponse({ status: 200, description: 'Per-country revenue breakdown' })
  @Roles(UserRole.PLATFORM_ADMIN)
  getRevenueByCountry() {
    return this.revenue.getRevenueByCountry();
  }

  @Get('revenue/top-tenants')
  @ApiOperation({ summary: 'Top-paying tenants by completed payments' })
  @ApiResponse({ status: 200, description: 'Top tenants ranked by revenue' })
  @Roles(UserRole.PLATFORM_ADMIN)
  getTopTenants() {
    return this.revenue.getTopTenants();
  }

  @Get('revenue/outstanding')
  @ApiOperation({ summary: 'Outstanding (unpaid) invoices per tenant' })
  @ApiResponse({ status: 200, description: 'Outstanding balances per tenant' })
  @Roles(UserRole.PLATFORM_ADMIN)
  getOutstanding() {
    return this.revenue.getOutstanding();
  }

  @Get('audit-logs/actions')
  @ApiOperation({ summary: 'Distinct audit-log actions (filter dropdown)' })
  @ApiResponse({ status: 200, description: 'Distinct action strings' })
  @Roles(UserRole.PLATFORM_ADMIN)
  getAuditActions() {
    return this.revenue.getAuditActions();
  }

  @Get('audit-logs/entity-types')
  @ApiOperation({
    summary: 'Distinct audit-log entity types (filter dropdown)',
  })
  @ApiResponse({ status: 200, description: 'Distinct entity-type strings' })
  @Roles(UserRole.PLATFORM_ADMIN)
  getAuditEntityTypes() {
    return this.revenue.getAuditEntityTypes();
  }
}
