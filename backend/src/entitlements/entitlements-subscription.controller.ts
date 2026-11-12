import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  UseGuards,
  Req,
  ParseUUIDPipe,
  ForbiddenException,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiExcludeEndpoint,
} from '@nestjs/swagger';
import { Request } from 'express';
import { EntitlementsService } from './entitlements.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { SkipSubscription } from '../common/decorators/skip-subscription.decorator';
import { Roles, UserRole } from '../auth/roles.decorator';
import { SkipRoles } from '../auth/skip-roles.decorator';
import { SubscribeToPlanDto } from './dto/subscribe-to-plan.dto';
import { CatalogueOperation } from '../subscriptions/release/release-operation.decorator';
import { ReleaseOperationGuard } from '../subscriptions/release/release-operation.guard';

@ApiTags('Entitlements')
@ApiBearerAuth('supabase-jwt')
@Controller('entitlements')
@SkipSubscription()
@UseGuards(SupabaseGuard, RolesGuard)
@Roles(UserRole.ADMIN, UserRole.OWNER)
export class EntitlementsSubscriptionController {
  constructor(private readonly entitlementsService: EntitlementsService) {}

  /**
   * Get all active plans from catalog
   */
  @Get('plans')
  @SkipRoles()
  @ApiOperation({ summary: 'Get all active plans from catalog' })
  async getActivePlans(): Promise<unknown[]> {
    return await this.entitlementsService.getActivePlans();
  }

  /**
   * Get features for a specific plan
   */
  @Get('plans/:planId/features')
  @ApiOperation({ summary: 'Get features for a specific plan' })
  async getPlanFeatures(
    @Param('planId', ParseUUIDPipe) planId: string,
  ): Promise<unknown[]> {
    return await this.entitlementsService.getPlanFeatures(planId);
  }

  /**
   * Get current tenant's subscription
   */
  @Get('subscription')
  // Tenant-scoped, non-sensitive subscription read consumed by useEntitlements
  // on every page for every role. Auth still required; scoped to the caller's
  // own tenant (req.user.tenant_id). Mutations below remain admin/owner-only.
  @SkipRoles()
  @ApiOperation({ summary: 'Get current tenant subscription' })
  async getTenantSubscription(@Req() req: Request) {
    const tenantId = req.user?.tenant_id;
    if (!tenantId) {
      return null;
    }
    return await this.entitlementsService.getTenantSubscription(tenantId);
  }

  /**
   * Subscribe the current tenant to a plan (or update subscription)
   */
  @Post('subscription')
  // Feature 93 (US-93.2/FR-003): prototype control. Unavailable until a profile
  // admits BP-SAAS-ACTIVATE-001; hidden from OpenAPI and generated clients.
  @ApiExcludeEndpoint()
  @CatalogueOperation('saas.subscription.create')
  @UseGuards(ReleaseOperationGuard)
  @ApiOperation({ summary: 'Subscribe tenant to a plan' })
  async subscribeToPlan(
    @Req() req: Request,
    @Body() dto: SubscribeToPlanDto,
  ): Promise<unknown> {
    const tenantId = req.user?.tenant_id;
    // SG-29/BDB-12: missing tenant context is a 403, not 200+success:false.
    if (!tenantId) {
      throw new ForbiddenException('No tenant context');
    }
    return await this.entitlementsService.subscribeToPlan(
      tenantId,
      dto.planId,
      dto.startTrial ?? true,
    );
  }

  /**
   * Cancel the current tenant's subscription at period end
   */
  @Post('subscription/cancel')
  // Feature 93: replaced by POST /subscription/cancellations (US-93.6).
  @ApiExcludeEndpoint()
  @CatalogueOperation('saas.subscription.cancel_legacy')
  @UseGuards(ReleaseOperationGuard)
  @ApiOperation({ summary: 'Cancel tenant subscription at period end' })
  async cancelSubscription(@Req() req: Request): Promise<{ success: boolean }> {
    const tenantId = req.user?.tenant_id;
    // SG-29/BDB-12: missing tenant context is a 403, not 200+success:false.
    if (!tenantId) {
      throw new ForbiddenException('No tenant context');
    }
    await this.entitlementsService.cancelSubscription(tenantId);
    return { success: true };
  }
}
