import {
  Controller,
  Get,
  Post,
  Body,
  Query,
  UseGuards,
  Req,
  ForbiddenException,
  ParseEnumPipe,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiQuery,
} from '@nestjs/swagger';
import { Request } from 'express';
import { EntitlementsService, QuotaStatus } from './entitlements.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { SkipSubscription } from '../common/decorators/skip-subscription.decorator';
import { Roles, UserRole } from '../auth/roles.decorator';
import { EntitlementsIncrementUsageDto } from './dto/increment-usage.dto';
import { LogEntitlementDenialDto } from './dto/log-denial.dto';
import { QuotaCounterKey } from './quota-counter-key';

/**
 * Quota/usage + denial endpoints for `entitlements`. Split out of
 * EntitlementsController to honour the controller god-files limit. Route paths,
 * guards, and role decorators are identical to the originals.
 */
@ApiTags('Entitlements')
@ApiBearerAuth('supabase-jwt')
@Controller('entitlements')
@SkipSubscription()
@UseGuards(SupabaseGuard, RolesGuard)
@Roles(UserRole.ADMIN, UserRole.OWNER)
export class EntitlementsQuotaController {
  constructor(private readonly entitlementsService: EntitlementsService) {}

  /**
   * Check if quota is available
   */
  @Get('quota/check')
  // Tenant-scoped read: teachers' UI checks quota before create actions.
  // Service scopes by the caller's tenant (req.user.tenant_id). No IDOR.
  @Roles(UserRole.ADMIN, UserRole.OWNER, UserRole.TEACHER)
  @ApiOperation({ summary: 'Check if quota is available for a counter' })
  @ApiQuery({ name: 'counterKey', enum: QuotaCounterKey })
  async checkQuota(
    @Req() req: Request,
    @Query('counterKey', new ParseEnumPipe(QuotaCounterKey))
    counterKey: QuotaCounterKey,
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
  // Usage mutations are privileged. Feature services meter completed teacher
  // operations server-side; a generic client-selected key could poison shared
  // tenant counters and deny legitimate operations for the billing period.
  @Roles(UserRole.ADMIN, UserRole.OWNER)
  @ApiOperation({ summary: 'Increment a usage counter' })
  async incrementUsage(
    @Req() req: Request,
    @Body() dto: EntitlementsIncrementUsageDto,
  ): Promise<{ success: boolean }> {
    const tenantId = req.user?.tenant_id;
    // SG-29/BDB-12: missing tenant context is a 403, not 200+success:false.
    if (!tenantId) {
      throw new ForbiddenException('No tenant context');
    }
    await this.entitlementsService.incrementUsageRequired(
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
  @ApiQuery({ name: 'counterKey', enum: QuotaCounterKey })
  async getCurrentUsage(
    @Req() req: Request,
    @Query('counterKey', new ParseEnumPipe(QuotaCounterKey))
    counterKey: QuotaCounterKey,
  ): Promise<{ usage: number }> {
    const tenantId = req.user?.tenant_id;
    if (!tenantId) {
      throw new ForbiddenException('No tenant context');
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
