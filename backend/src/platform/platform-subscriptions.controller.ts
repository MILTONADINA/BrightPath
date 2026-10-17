import { Controller, Get, Post, Body, Param, UseGuards } from '@nestjs/common';
import { ParseUUIDPipe } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { PlatformService } from './platform.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { UpsertTenantSubscriptionDto } from './dto/upsert-tenant-subscription.dto';
import { UpsertSubscriptionPlanDto } from './dto/update-tenant.dto';
import * as PlatformDocs from './platform-exact-money-response-docs.decorator';

/// Subscription-plan and tenant-subscription endpoints, split out of
/// PlatformTenantsController when the R101 pagination work pushed that file to
/// 152 lines against the 150-line controller cap. `@Controller('platform')` and
/// every route path are unchanged, so this is a pure file split — no route,
/// guard or role moves.
@ApiTags('Platform Admin')
@ApiBearerAuth('supabase-jwt')
@Controller('platform')
@UseGuards(SupabaseGuard, RolesGuard)
export class PlatformSubscriptionsController {
  constructor(private readonly platformService: PlatformService) {}

  @Post('subscription-plans')
  @ApiOperation({ summary: 'Create or update a subscription plan' })
  @PlatformDocs.ApiPlatformSubscriptionPlanMutationResponse()
  @Roles(UserRole.PLATFORM_ADMIN)
  upsertSubscriptionPlan(@Body() plan: UpsertSubscriptionPlanDto) {
    return this.platformService.upsertSubscriptionPlan(plan);
  }

  @Get('tenants/:tenantId/subscription')
  @ApiOperation({ summary: 'Get subscription for a tenant' })
  @Roles(UserRole.PLATFORM_ADMIN)
  async getTenantSubscription(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
  ) {
    return this.platformService.getTenantSubscription(tenantId);
  }

  @Post('tenants/:tenantId/subscription')
  @ApiOperation({ summary: 'Create or update tenant subscription' })
  @Roles(UserRole.PLATFORM_ADMIN)
  async upsertTenantSubscription(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Body() dto: UpsertTenantSubscriptionDto,
  ) {
    return this.platformService.upsertTenantSubscription(tenantId, dto);
  }
}
