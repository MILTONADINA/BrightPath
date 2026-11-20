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
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
  ApiGoneResponse,
  ApiConflictResponse,
  ApiResponse,
} from '@nestjs/swagger';
import { PlatformService } from './platform.service';
import { PlatformTenantsService } from './platform-tenants.service';
import { PlatformTenantPrincipalService } from './platform-tenant-principal.service';
import { PrismaService } from '../prisma/prisma.service';
import { platformSubscriptionSummary } from './platform-subscription-summary.helper';
import { PlatformTenantAnalyticsService } from './platform-tenant-analytics.service';
import { PlatformOperatorGrantGuard } from './platform-operator-grant.guard';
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
@ApiTags('Platform Admin')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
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
  @Roles(UserRole.PLATFORM_ADMIN)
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
  @ApiOperation({
    summary:
      'Create a tenant; its slug is reserved and confirmed as a slug claim (FR-024)',
  })
  @ApiResponse({
    status: 201,
    description: 'Tenant created with a confirmed slug claim',
  })
  @ApiConflictResponse({
    description: 'TENANT.SLUG.CONFLICT (uniform; no suffixing)',
  })
  @ApiGoneResponse({
    description:
      'PLATFORM.OPERATION.RETIRED: custom_domain binds only via domain claims',
  })
  @UseGuards(PlatformOperatorGrantGuard)
  @Roles(UserRole.PLATFORM_ADMIN)
  async createTenant(@Req() req: Request, @Body() dto: CreateTenantDto) {
    return this.tenantsService.createTenant(dto, requireActorId(req.user?.sub));
  }
  @Delete('tenants/:id')
  @ApiOperation({
    summary:
      'Retired: decommission is a restriction (FR-022) or a deletion plan (FR-019/FR-020)',
  })
  @ApiGoneResponse({
    description:
      'PLATFORM.OPERATION.RETIRED; details.replacements names the operations',
  })
  @UseGuards(PlatformOperatorGrantGuard)
  @Roles(UserRole.PLATFORM_ADMIN)
  deleteTenant(@Param('id', ParseUUIDPipe) _id: string): never {
    throw legacyOperationRetired('DELETE tenant (status decommission)', [
      LEGACY_REPLACEMENTS.restrict,
      'POST /platform/tenants/:tenantId/deletion-plans',
    ]);
  }
  @Get('tenants/:id')
  @ApiOperation({ summary: 'Get tenant by ID' })
  @Roles(UserRole.PLATFORM_ADMIN)
  async getTenantById(@Param('id', ParseUUIDPipe) id: string) {
    return this.platformService.getTenantById(id);
  }
  @Patch('tenants/:id')
  @ApiOperation({
    summary:
      'Update tenant name, tier or country (domain/status/slug are separate operations)',
  })
  @ApiResponse({ status: 200, description: 'Updated tenant row' })
  @UseGuards(PlatformOperatorGrantGuard)
  @Roles(UserRole.PLATFORM_ADMIN)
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
  @Roles(
    UserRole.SCHOOL_ADMIN,
    UserRole.ADMIN,
    UserRole.PRINCIPAL,
    UserRole.PLATFORM_ADMIN,
  )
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
  @Roles(UserRole.PLATFORM_ADMIN, UserRole.VENDOR)
  getSubscriptionSummary() {
    // The page that consumes this used to state its plan mix and renewal
    // pipeline as JSX literals and issued no request at all.
    return platformSubscriptionSummary(this.prisma);
  }
}
