import {
  Controller,
  Get,
  Post,
  Body,
  Query,
  UseGuards,
  Request,
  Logger,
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
import { SkipSubscription } from '../common/decorators/skip-subscription.decorator';
import { PrismaService } from '../prisma/prisma.service';
import {
  IncrementUsageDto,
  CheckRateLimitDto,
  RecordUsageDto,
} from './dto/billing.dto';

interface AuthenticatedRequest extends Request {
  user: { sub: string; tenant_id?: string };
}

/**
 * Billing Controller
 * Handles usage tracking, rate limiting, and quota management
 * Note: Uses raw SQL for tables not in Prisma schema
 */
@ApiTags('Finance - Billing')
@ApiBearerAuth('supabase-jwt')
@Controller('billing')
@SkipSubscription()
@UseGuards(SupabaseGuard, RolesGuard)
export class BillingController {
  private readonly logger = new Logger(BillingController.name);

  constructor(private readonly prisma: PrismaService) {}

  /**
   * Get current usage for a feature
   */
  @ApiOperation({ summary: 'Get current usage for a feature' })
  @ApiResponse({ status: 200, description: 'Get current usage for a feature' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @Get('usage/current')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.OWNER)
  @ApiOperation({ summary: 'Get current usage for a feature' })
  @ApiResponse({ status: 200, description: 'Current usage value returned' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden — insufficient role' })
  async getCurrentUsage(
    @Request() req: AuthenticatedRequest,
    @Query('tenantId') tenantId?: string,
    @Query('featureKey') featureKey?: string,
  ) {
    const effectiveTenantId = tenantId || req.user.tenant_id;

    if (!effectiveTenantId || !featureKey) {
      return { current_value: 0 };
    }

    // Use raw query since usage_counters may not be in Prisma schema
    try {
      const result = await this.prisma.$queryRaw<
        Array<{ current_value: number }>
      >`
        SELECT current_value FROM usage_counters
        WHERE tenant_id = ${effectiveTenantId}
        AND counter_key = ${featureKey}
        ORDER BY period_start DESC
        LIMIT 1
      `;
      return { current_value: result?.[0]?.current_value ?? 0 };
    } catch (error) {
      this.logger.error('getCurrentUsage failed', (error as Error)?.message || error);
      return { current_value: 0 };
    }
  }

  /**
   * Increment usage counter
   */
  @Post('usage/increment')
  @Roles(UserRole.ADMIN, UserRole.OWNER)
  @ApiOperation({ summary: 'Increment a usage counter for a feature' })
  @ApiResponse({ status: 201, description: 'Usage counter incremented' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden — insufficient role' })
  async incrementUsage(
    @Request() req: AuthenticatedRequest,
    @Body() data: IncrementUsageDto,
  ) {
    const effectiveTenantId = data.tenantId || req.user.tenant_id;

    if (!effectiveTenantId) {
      return { success: false, error: 'No tenant ID' };
    }

    try {
      // Try to upsert usage counter
      await this.prisma.$executeRaw`
        INSERT INTO usage_counters (tenant_id, counter_key, current_value, period_start, period_end)
        VALUES (${effectiveTenantId}, ${data.featureKey}, ${data.increment},
                date_trunc('month', NOW()), (date_trunc('month', NOW()) + INTERVAL '1 month - 1 day'))
        ON CONFLICT (tenant_id, counter_key, period_start)
        DO UPDATE SET current_value = usage_counters.current_value + ${data.increment}
      `;
      return { success: true };
    } catch (error) {
      this.logger.error('incrementUsage failed', (error as Error)?.message || error);
      return { success: true, note: 'Usage tracking not configured' };
    }
  }

  /**
   * Get usage summary for a tenant
   */
  @Get('usage/summary')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.OWNER)
  @ApiOperation({ summary: 'Get usage summary for the current tenant' })
  @ApiResponse({ status: 200, description: 'Usage summary returned' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden — insufficient role' })
  async getUsageSummary(
    @Request() req: AuthenticatedRequest,
    @Query('tenantId') tenantId?: string,
  ) {
    const effectiveTenantId = tenantId || req.user.tenant_id;

    if (!effectiveTenantId) {
      return [];
    }

    try {
      const counters = await this.prisma.$queryRaw<
        Array<{ counter_key: string; current_value: number }>
      >`
        SELECT counter_key, current_value FROM usage_counters
        WHERE tenant_id = ${effectiveTenantId}
        AND period_end >= NOW()
      `;
      return counters;
    } catch (error) {
      this.logger.error('getUsageSummary failed', (error as Error)?.message || error);
      return [];
    }
  }

  /**
   * Check rate limit
   */
  @Post('rate-limit/check')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER, UserRole.OWNER)
  @ApiOperation({ summary: 'Check if an operation is within its rate limit' })
  @ApiResponse({ status: 201, description: 'Rate limit check result returned' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden — insufficient role' })
  async checkRateLimit(
    @Request() req: AuthenticatedRequest,
    @Body() data: CheckRateLimitDto,
  ) {
    const tenantId = req.user.tenant_id;

    if (!tenantId) {
      return { allowed: true }; // No tenant = no limit
    }

    // Default limits per operation
    const limits: Record<string, number> = {
      bulk_import: 1000,
      invite_send: 100,
      export: 50,
      message_send: 500,
    };

    const limit = limits[data.operation] || 100;

    // Get current usage
    try {
      const result = await this.prisma.$queryRaw<
        Array<{ current_value: number }>
      >`
        SELECT current_value FROM usage_counters
        WHERE tenant_id = ${tenantId}
        AND counter_key = ${data.operation}
        AND period_end >= NOW()
        LIMIT 1
      `;

      const currentUsage = result?.[0]?.current_value ?? 0;
      const available = limit - currentUsage;

      if (currentUsage + data.count <= limit) {
        return { allowed: true, available, limit };
      }

      return {
        allowed: false,
        available: Math.max(0, available),
        limit,
        reason: `Quota exceeded for ${data.operation}. Limit: ${limit} per month.`,
      };
    } catch (error) {
      this.logger.error('checkRateLimit failed', (error as Error)?.message || error);
      return { allowed: true, limit };
    }
  }

  @ApiOperation({ summary: 'Record usage after operation' })
  @ApiResponse({ status: 200, description: 'Record usage after operation' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  /**
   * Record usage after operation
   */
  @Post('usage/record')
  @Roles(UserRole.ADMIN, UserRole.OWNER)
  @ApiOperation({ summary: 'Record usage after completing an operation' })
  @ApiResponse({ status: 201, description: 'Usage recorded' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden — insufficient role' })
  async recordUsage(
    @Request() req: AuthenticatedRequest,
    @Body() data: RecordUsageDto,
  ) {
    return this.incrementUsage(req, {
      featureKey: data.operation,
      increment: data.count,
    });
  }

  /**
   * Get usage stats for display
   */
  @Get('usage/stats')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.OWNER)
  @ApiOperation({ summary: 'Get usage statistics for an operation' })
  @ApiResponse({ status: 200, description: 'Usage stats returned' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden — insufficient role' })
  async getUsageStats(
    @Request() req: AuthenticatedRequest,
    @Query('operation') operation: string,
  ) {
    const tenantId = req.user.tenant_id;

    if (!tenantId) {
      return { current: 0, limit: null, percent_used: 0, unlimited: true };
    }

    // Get limit for operation
    const limits: Record<string, number> = {
      bulk_import: 1000,
      invite_send: 100,
      export: 50,
      message_send: 500,
    };

    const limit = limits[operation] || null;

    // Get current usage
    try {
      const result = await this.prisma.$queryRaw<
        Array<{ current_value: number }>
      >`
        SELECT current_value FROM usage_counters
        WHERE tenant_id = ${tenantId}
        AND counter_key = ${operation}
        AND period_end >= NOW()
        LIMIT 1
      `;

      const current = result?.[0]?.current_value ?? 0;
      const percentUsed = limit ? Math.round((current / limit) * 100) : 0;

      return { current, limit, percent_used: percentUsed, unlimited: !limit };
    } catch (error) {
      this.logger.error('getUsageStats failed', (error as Error)?.message || error);
      return { current: 0, limit, percent_used: 0, unlimited: !limit };
    }
  }
}
