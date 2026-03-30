import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Query,
  UseGuards,
  Req,
  ParseUUIDPipe,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import { Request } from 'express';
import {
  EntitlementsService,
  QuotaStatus,
  Entitlement,
} from './entitlements.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { IncrementUsageDto } from './dto/increment-usage.dto';
import { SubscribeToPlanDto } from './dto/subscribe-to-plan.dto';
import { LogEntitlementDenialDto } from './dto/log-denial.dto';

@ApiTags('Entitlements')
@ApiBearerAuth('supabase-jwt')
@Controller('entitlements')
@UseGuards(SupabaseGuard, RolesGuard)
@Roles(UserRole.ADMIN, UserRole.OWNER)
export class EntitlementsController {
  constructor(private readonly entitlementsService: EntitlementsService) {}

  /**
   * Get all entitlements for the current tenant
   */
  @ApiOperation({ summary: 'Get entitlements for current tenant' })
  @ApiResponse({ status: 200, description: 'Get entitlements for current tenant' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @Get()
  @ApiOperation({ summary: 'Get all entitlements for the current tenant' })
  async getTenantEntitlements(@Req() req: Request): Promise<Entitlement[]> {
    const tenantId = req.user?.tenant_id;
    if (!tenantId) {
      return [];
    }
    return this.entitlementsService.getTenantEntitlements(tenantId);
  }

  /**
   * Get entitlements for a specific tenant (admin use)
   */
  @Get('tenant/:tenantId')
  @ApiOperation({ summary: 'Get entitlements for a specific tenant' })
  async getEntitlementsForTenant(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
  ): Promise<Entitlement[]> {
    return this.entitlementsService.getTenantEntitlements(tenantId);
  }

  /**
   * Check if quota is available
   */
  @Get('quota/check')
  @ApiOperation({ summary: 'Check if quota is available for a counter' })
  async checkQuota(
    @Req() req: Request,
    @Query('counterKey') counterKey: string,
    @Query('increment') increment?: string,
  ): Promise<QuotaStatus> {
    const tenantId = req.user?.tenant_id;
    if (!tenantId) {
      return { allowed: false, unlimited: false, reason: 'No tenant context' };
    }
    return this.entitlementsService.checkQuotaAvailable(
      tenantId,
      counterKey,
      increment ? parseInt(increment, 10) : 1,
    );
  }

  /**
   * Increment usage counter
   */
  @Post('quota/increment')
  @ApiOperation({ summary: 'Increment a usage counter' })
  async incrementUsage(
    @Req() req: Request,
    @Body() dto: IncrementUsageDto,
  ): Promise<{ success: boolean }> {
    const tenantId = req.user?.tenant_id;
    if (!tenantId) {
      return { success: false };
    }
    await this.entitlementsService.incrementUsage(
      tenantId,
      dto.counterKey,
      dto.incrementBy || 1,
    );
    return { success: true };
  }

  /**
   * Get current usage for a counter
   */
  @Get('quota/usage')
  @ApiOperation({ summary: 'Get current usage for a counter' })
  async getCurrentUsage(
    @Req() req: Request,
    @Query('counterKey') counterKey: string,
  ): Promise<{ usage: number }> {
    const tenantId = req.user?.tenant_id;
    if (!tenantId) {
      return { usage: 0 };
    }
    const usage = await this.entitlementsService.getCurrentUsage(
      tenantId,
      counterKey,
    );
    return { usage };
  }

  /**
   * Log an entitlement denial
   */
  @Post('denial')
  @ApiOperation({ summary: 'Log an entitlement denial' })
  async logDenial(
    @Req() req: Request,
    @Body() dto: LogEntitlementDenialDto,
  ): Promise<{ success: boolean }> {
    const tenantId = req.user?.tenant_id;
    const userId = req.user?.sub || null;
    if (!tenantId) {
      return { success: false };
    }
    await this.entitlementsService.logEntitlementDenial(
      tenantId,
      userId,
      dto.featureKey,
      dto.denialReason,
      dto.requestedAction,
      dto.metadata,
    );
    return { success: true };
  }

  // ==================== Subscription & Plan Endpoints ====================

  /**
   * Get all active plans from catalog
   */
  @Get('plans')
  @ApiOperation({ summary: 'Get all active plans from catalog' })
  async getActivePlans(): Promise<unknown[]> {
    return await this.entitlementsService.getActivePlans();
  }

  /**
   * Get features for a specific plan
   */
  @Get('plans/:planId/features')
  @ApiOperation({ summary: 'Get features for a specific plan' })
  async getPlanFeatures(@Param('planId', ParseUUIDPipe) planId: string): Promise<unknown[]> {
    return await this.entitlementsService.getPlanFeatures(planId);
  }

  /**
   * Get current tenant's subscription
   */
  @Get('subscription')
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
  @ApiOperation({ summary: 'Subscribe tenant to a plan' })
  async subscribeToPlan(
    @Req() req: Request,
    @Body() dto: SubscribeToPlanDto,
  ): Promise<unknown> {
    const tenantId = req.user?.tenant_id;
    if (!tenantId) {
      return { success: false };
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
  @ApiOperation({ summary: 'Cancel tenant subscription at period end' })
  async cancelSubscription(@Req() req: Request): Promise<{ success: boolean }> {
    const tenantId = req.user?.tenant_id;
    if (!tenantId) {
      return { success: false };
    }
    await this.entitlementsService.cancelSubscription(tenantId);
    return { success: true };
  }
}
