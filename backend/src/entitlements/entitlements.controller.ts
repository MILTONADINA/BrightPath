import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Query,
  UseGuards,
  Req,
} from '@nestjs/common';
import { Request } from 'express';
import {
  EntitlementsService,
  QuotaStatus,
  Entitlement,
} from './entitlements.service';
import { SupabaseGuard } from '../auth/supabase.guard';

@Controller('entitlements')
@UseGuards(SupabaseGuard)
export class EntitlementsController {
  constructor(private readonly entitlementsService: EntitlementsService) {}

  /**
   * Get all entitlements for the current tenant
   */
  @Get()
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
  async getEntitlementsForTenant(
    @Param('tenantId') tenantId: string,
  ): Promise<Entitlement[]> {
    return this.entitlementsService.getTenantEntitlements(tenantId);
  }

  /**
   * Check if quota is available
   */
  @Get('quota/check')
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
  async incrementUsage(
    @Req() req: Request,
    @Body() body: { counterKey: string; incrementBy?: number },
  ): Promise<{ success: boolean }> {
    const tenantId = req.user?.tenant_id;
    if (!tenantId) {
      return { success: false };
    }
    await this.entitlementsService.incrementUsage(
      tenantId,
      body.counterKey,
      body.incrementBy || 1,
    );
    return { success: true };
  }

  /**
   * Get current usage for a counter
   */
  @Get('quota/usage')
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
  async logDenial(
    @Req() req: Request,
    @Body()
    body: {
      featureKey: string;
      denialReason: string;
      requestedAction?: string;
      metadata?: Record<string, unknown>;
    },
  ): Promise<{ success: boolean }> {
    const tenantId = req.user?.tenant_id;
    const userId = req.user?.sub || null;
    if (!tenantId) {
      return { success: false };
    }
    await this.entitlementsService.logEntitlementDenial(
      tenantId,
      userId,
      body.featureKey,
      body.denialReason,
      body.requestedAction,
      body.metadata,
    );
    return { success: true };
  }
}
