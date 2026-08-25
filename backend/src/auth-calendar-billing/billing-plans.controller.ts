import {
  Controller,
  ForbiddenException,
  Get,
  Param,
  ParseUUIDPipe,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { SkipRoles } from '../auth/skip-roles.decorator';
import { SkipSubscription } from '../common/decorators/skip-subscription.decorator';
import {
  AuthCalendarBillingService,
  ActivePlanInstanceResult,
} from './auth-calendar-billing.service';
import type { RoleScopedRequest } from '../auth/roles.guard';

/**
 * Billing — the tenant's currently active plan instance, used by the settings
 * page to show the subscription plan, cadence and pricing.
 */
@ApiTags('Billing')
@ApiBearerAuth('supabase-jwt')
@Controller('billing')
@UseGuards(SupabaseGuard, RolesGuard)
export class BillingPlansController {
  constructor(private readonly service: AuthCalendarBillingService) {}

  @Get('tenant-plans/active')
  @SkipSubscription()
  @Roles(
    UserRole.ADMIN,
    UserRole.OWNER,
    UserRole.ORG_ADMIN,
    UserRole.PLATFORM_ADMIN,
  )
  @ApiOperation({ summary: 'Get the active plan instance for the tenant' })
  @ApiResponse({ status: 200, description: 'Active plan instance returned' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async getActivePlan(
    @Req() req: RoleScopedRequest,
  ): Promise<ActivePlanInstanceResult | null> {
    if (!req.organizationScope?.tenantWide || !req.user.tenant_id) {
      throw new ForbiddenException(
        'A tenant-wide role grant is required to read tenant billing',
      );
    }
    const tenantId = await this.service.getTenantId(req.user.sub);
    return this.service.getActivePlanInstance(tenantId);
  }

  // No @Roles — the entitlements context loads the active plan's tier on every
  // page for every authenticated role (teacher/parent/student included), so this
  // benign lookup stays open to any authenticated user (RolesGuard allows when
  // no roles are required).
  @Get('plans/:planId/tier')
  @SkipRoles()
  @ApiOperation({ summary: 'Get the tier name for a plan id' })
  @ApiResponse({ status: 200, description: 'Tier name (or null) returned' })
  async getPlanTier(
    @Param('planId', ParseUUIDPipe) planId: string,
  ): Promise<{ tier_name: string } | null> {
    return this.service.getPlanTier(planId);
  }
}
