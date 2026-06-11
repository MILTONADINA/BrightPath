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
  ForbiddenException,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { Request } from 'express';
import {
  EntitlementsService,
  QuotaStatus,
  Entitlement,
} from './entitlements.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { SkipSubscription } from '../common/decorators/skip-subscription.decorator';
import { SkipRoles } from '../auth/skip-roles.decorator';
import { Roles, UserRole } from '../auth/roles.decorator';
import { IncrementUsageDto } from './dto/increment-usage.dto';
import { LogEntitlementDenialDto } from './dto/log-denial.dto';

@ApiTags('Entitlements')
@ApiBearerAuth('supabase-jwt')
@Controller('entitlements')
@SkipSubscription()
@UseGuards(SupabaseGuard, RolesGuard)
@Roles(UserRole.ADMIN, UserRole.OWNER)
export class EntitlementsController {
  constructor(private readonly entitlementsService: EntitlementsService) {}

  /**
   * Get all entitlements for the current tenant
   */
  @Get()
  // Tenant-scoped, non-sensitive plan/quota read consumed by useEntitlements on
  // EVERY page for every role. Auth still required; service scopes to the
  // caller's own tenant (req.user.tenant_id) so there is no cross-tenant leak.
  @SkipRoles()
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
  // Same as above — any authenticated user may read their OWN tenant's plan
  // limits (the guard below rejects any other tenantId, so no IDOR).
  @SkipRoles()
  @ApiOperation({ summary: 'Get entitlements for a specific tenant' })
  async getEntitlementsForTenant(
    @Req() req: Request,
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
  ): Promise<Entitlement[]> {
    // A caller may only read their OWN tenant's entitlements.
    if (req.user?.tenant_id !== tenantId) {
      throw new ForbiddenException('Cannot access another tenant');
    }
    return this.entitlementsService.getTenantEntitlements(tenantId);
  }

  /**
   * Check if quota is available
   */
  @Get('quota/check')
  // Tenant-scoped read: teachers' UI checks quota before create actions.
  // Service scopes by the caller's tenant (req.user.tenant_id). No IDOR.
  @Roles(UserRole.ADMIN, UserRole.OWNER, UserRole.TEACHER)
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
  @Post('quota/increment')
  @ApiOperation({ summary: 'Increment a usage counter' })
  async incrementUsage(
    @Req() req: Request,
    @Body() dto: IncrementUsageDto,
  ): Promise<{ success: boolean }> {
    const tenantId = req.user?.tenant_id;
    // SG-29/BDB-12: missing tenant context is a 403, not 200+success:false.
    if (!tenantId) {
      throw new ForbiddenException('No tenant context');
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
  // Tenant-scoped read: teachers' UI shows current usage vs quota.
  // Service scopes by the caller's tenant (req.user.tenant_id). No IDOR.
  @Roles(UserRole.ADMIN, UserRole.OWNER, UserRole.TEACHER)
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
    // SG-29/BDB-12: missing tenant context is a 403, not 200+success:false.
    if (!tenantId) {
      throw new ForbiddenException('No tenant context');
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
}
