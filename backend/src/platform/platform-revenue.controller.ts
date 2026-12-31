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
import { RolesOrPlatformOperator } from './platform-operator-grant.guard';
import { DashboardTenantsQueryDto } from './dto/dashboard-tenants-query.dto';
import * as PlatformDocs from './platform-exact-money-response-docs.decorator';
import {
  AuditDisclosureGuard,
  AuditDisclosureRoute,
} from '../audit/audit-disclosure.guard';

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
  @RolesOrPlatformOperator()
  getDashboardTenants(@Query() query: DashboardTenantsQueryDto) {
    return this.revenue.getDashboardTenants(query.search);
  }

  @Get('dashboard/payment-issues')
  @ApiOperation({ summary: 'List tenants with payment/subscription issues' })
  @PlatformDocs.ApiPlatformDashboardPaymentIssuesResponse()
  @RolesOrPlatformOperator()
  getPaymentIssues() {
    return this.revenue.getPaymentIssues();
  }

  @Get('revenue/monthly')
  @ApiOperation({ summary: 'Monthly completed-payment revenue series' })
  @PlatformDocs.ApiPlatformMonthlyRevenueResponse()
  @Roles()
  getMonthlyRevenue() {
    return this.revenue.getMonthlyRevenue();
  }

  @Get('revenue/by-plan')
  @ApiOperation({ summary: 'Revenue + subscribers grouped by plan' })
  @PlatformDocs.ApiPlatformRevenueByPlanResponse()
  @Roles(UserRole.PLATFORM_ADMIN)
  getRevenueByPlan() {
    return this.revenue.getRevenueByPlan();
  }

  @Get('revenue/by-country')
  @ApiOperation({ summary: 'Revenue + tenants grouped by country' })
  @PlatformDocs.ApiPlatformRevenueByCountryResponse()
  @Roles()
  getRevenueByCountry() {
    return this.revenue.getRevenueByCountry();
  }

  @Get('revenue/top-tenants')
  @ApiOperation({ summary: 'Top-paying tenants by completed payments' })
  @PlatformDocs.ApiPlatformTopTenantsResponse()
  @Roles()
  getTopTenants() {
    return this.revenue.getTopTenants();
  }

  @Get('revenue/outstanding')
  @ApiOperation({ summary: 'Outstanding (unpaid) invoices per tenant' })
  @PlatformDocs.ApiPlatformOutstandingResponse()
  @Roles(UserRole.PLATFORM_ADMIN)
  getOutstanding() {
    return this.revenue.getOutstanding();
  }

  @Get('audit-logs/actions')
  @ApiOperation({ summary: 'Distinct audit-log actions (filter dropdown)' })
  @ApiResponse({
    status: 200,
    description: 'Distinct action strings (at most 100, no counts)',
  })
  // Feature 37 FR-002: operator route denied (empty role set) until a
  // control-plane classification admits it; feature 78 guards stay attached.
  @Roles()
  @UseGuards(AuditDisclosureGuard)
  @AuditDisclosureRoute({
    route: 'GET /platform/audit-logs/actions',
    scope: 'platform',
  })
  getAuditActions() {
    return this.revenue.getAuditActions();
  }

  @Get('audit-logs/entity-types')
  @ApiOperation({
    summary: 'Distinct audit-log entity types (filter dropdown)',
  })
  @ApiResponse({
    status: 200,
    description: 'Distinct entity-type strings (at most 100, no counts)',
  })
  // Feature 37 FR-002: operator route denied (empty role set) until a
  // control-plane classification admits it; feature 78 guards stay attached.
  @Roles()
  @UseGuards(AuditDisclosureGuard)
  @AuditDisclosureRoute({
    route: 'GET /platform/audit-logs/entity-types',
    scope: 'platform',
  })
  getAuditEntityTypes() {
    return this.revenue.getAuditEntityTypes();
  }
}
