import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  Req,
  HttpCode,
  HttpStatus,
  UseGuards,
  ParseUUIDPipe,
  Query,
} from '@nestjs/common';
import { Request } from 'express';
import { ApiOperation } from '@nestjs/swagger';
import { PlatformService } from './platform.service';
import { PlatformTenantsService } from './platform-tenants.service';
import { PlatformTenantPrincipalService } from './platform-tenant-principal.service';
import { PrismaService } from '../prisma/prisma.service';
import { platformSubscriptionSummary } from './platform-subscription-summary.helper';
import { PlatformTenantAnalyticsService } from './platform-tenant-analytics.service';
import {
  ApiTenantCreatedDocs,
  PlanReaders,
  PlatformAdminApi,
  ApiDeleteTenantDocs,
  ApiTenantUpdatedOkDocs,
  PlatformTenantLifecycle,
} from './platform-tenant-lifecycle.decorator';
import { RolesOrPlatformOperator } from './platform-operator-grant.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { CreateTenantDto } from './dto/create-tenant.dto';
import { UpdateTenantDto } from './dto/update-tenant.dto';
import { PlatformTenantsQueryDto } from './dto/platform-tenants-query.dto';
import * as PlatformDocs from './platform-exact-money-response-docs.decorator';
import { requireActorId } from '../common/require-actor-id';
import {
  LEGACY_REPLACEMENTS,
  legacyOperationRetired,
} from './platform-legacy-bypass.helper';
@PlatformAdminApi()
@Controller('platform')
@UseGuards(SupabaseGuard, RolesGuard)
export class PlatformTenantsController {
  constructor(
    private readonly platformService: PlatformService,
    private readonly tenantsService: PlatformTenantsService,
    private readonly tenantPrincipalService: PlatformTenantPrincipalService,
    private readonly tenantAnalyticsService: PlatformTenantAnalyticsService,
    private readonly prisma: PrismaService,
  ) {}
  @Get('tenants')
  @ApiOperation({ summary: 'List all tenants' })
  @RolesOrPlatformOperator()
  async getTenants(@Query() query: PlatformTenantsQueryDto) {
    return this.platformService.getTenants(
      query.limit ?? 100,
      query.search,
      query.after,
    );
  }
  @Get('tenants/analytics-comparison')
  @ApiOperation({ summary: 'Cross-tenant analytics comparison' })
  @Roles()
  async getTenantAnalyticsComparison() {
    return this.tenantAnalyticsService.getTenantAnalyticsComparison();
  }
  @Get('tenants/counts-by-level')
  @ApiOperation({ summary: 'Tenant counts grouped by institution level' })
  @Roles(UserRole.PLATFORM_ADMIN)
  async getTenantCountsByLevel() {
    return this.tenantAnalyticsService.getTenantCountsByLevel();
  }
  @Post('tenants')
  @HttpCode(HttpStatus.CREATED)
  @ApiTenantCreatedDocs()
  @PlatformTenantLifecycle()
  async createTenant(@Req() req: Request, @Body() dto: CreateTenantDto) {
    return this.tenantsService.createTenant(dto, requireActorId(req.user?.sub));
  }
  @Delete('tenants/:id')
  @ApiDeleteTenantDocs()
  @PlatformTenantLifecycle()
  deleteTenant(@Param('id', ParseUUIDPipe) _id: string): never {
    throw legacyOperationRetired('DELETE tenant (status decommission)', [
      LEGACY_REPLACEMENTS.restrict,
      'POST /platform/tenants/:tenantId/deletion-plans',
    ]);
  }
  @Get('tenants/:id')
  @ApiOperation({ summary: 'Get tenant by ID' })
  @RolesOrPlatformOperator()
  async getTenantById(@Param('id', ParseUUIDPipe) id: string) {
    return this.platformService.getTenantById(id);
  }
  @Patch('tenants/:id')
  @ApiTenantUpdatedOkDocs()
  @PlatformTenantLifecycle()
  async updateTenant(
    @Req() req: Request,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() data: UpdateTenantDto,
  ) {
    return this.platformService.updateTenant(
      id,
      data,
      requireActorId(req.user?.sub),
    );
  }
  @Get('tenants/:id/analytics')
  @ApiOperation({ summary: 'Get analytics for a specific tenant' })
  @Roles()
  async getTenantAnalytics(@Param('id', ParseUUIDPipe) id: string) {
    return this.platformService.getTenantAnalytics(id);
  }
  @Get('tenants/:id/principal-user')
  @ApiOperation({ summary: "Resolve a tenant's principal user" })
  @Roles()
  async getTenantPrincipalUser(@Param('id', ParseUUIDPipe) id: string) {
    return this.tenantPrincipalService.getTenantPrincipalUser(id);
  }
  @Get('plans')
  @ApiOperation({ summary: 'Get all subscription plans' })
  @PlatformDocs.ApiPlatformPlansResponse()
  @PlanReaders()
  async getAllPlans() {
    return this.platformService.getAllPlans();
  }
  @Get('subscription-plans')
  @ApiOperation({ summary: 'Get assignable subscription plans (plan_catalog)' })
  @PlatformDocs.ApiPlatformSubscriptionPlanCatalogResponse()
  @Roles(UserRole.PLATFORM_ADMIN)
  getSubscriptionPlans() {
    return this.tenantAnalyticsService.getSubscriptionPlanCatalog();
  }
  @Get('subscriptions/summary')
  @ApiOperation({
    summary: 'Plan mix by tier and renewals due this month (platform-wide)',
  })
  @RolesOrPlatformOperator(UserRole.VENDOR)
  getSubscriptionSummary() {
    // The page that consumes this used to state its plan mix and renewal
    // pipeline as JSX literals and issued no request at all.
    return platformSubscriptionSummary(this.prisma);
  }
}
