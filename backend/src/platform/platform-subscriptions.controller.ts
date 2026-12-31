import { Controller, Get, Post, Body, Param, UseGuards } from '@nestjs/common';
import { ParseUUIDPipe } from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiGoneResponse,
} from '@nestjs/swagger';
import { OperatorPicker } from './platform-tenant-lifecycle.decorator';
import { PlatformService } from './platform.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { UpsertSubscriptionPlanDto } from './dto/update-tenant.dto';
import * as PlatformDocs from './platform-exact-money-response-docs.decorator';
import { legacySubscriptionUpsertRetired } from './platform-legacy-bypass.helper';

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
  @OperatorPicker()
  async getTenantSubscription(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
  ) {
    return this.platformService.getTenantSubscription(tenantId);
  }

  /**
   * Retired (feature 36 US-36.2, FR-006/FR-007/FR-011/FR-012). The old upsert
   * set any status (default 'active') and hard-coded a 30-day period and trial
   * with no approved offer or collection evidence. Terms now activate only via
   * SubscriptionActivationService (approved offer + conclusive evidence) and a
   * trial only via TenantTrialService; this route refuses before reading any
   * body, so no client request can activate, extend or convert anything here.
   */
  @Post('tenants/:tenantId/subscription')
  @ApiOperation({
    summary:
      'Retired: use POST /platform/tenants/:tenantId/subscriptions or /trials',
    deprecated: true,
  })
  @ApiGoneResponse({
    description:
      'PLATFORM.OPERATION.RETIRED; details.replacements names the activation and trial operations',
  })
  @Roles(UserRole.PLATFORM_ADMIN)
  upsertTenantSubscription(
    @Param('tenantId', ParseUUIDPipe) _tenantId: string,
  ): never {
    throw legacySubscriptionUpsertRetired();
  }
}
