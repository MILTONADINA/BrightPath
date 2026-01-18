import {
  Controller,
  Get,
  Post,
  Body,
  Query,
  UseGuards,
  Request,
} from '@nestjs/common';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { PrismaService } from '../prisma/prisma.service';

interface AuthenticatedRequest extends Request {
  user: { sub: string; tenant_id?: string };
}

/**
 * Billing Controller
 * Handles usage tracking, rate limiting, and quota management
 * Note: Uses raw SQL for tables not in Prisma schema
 */
@Controller('billing')
@UseGuards(SupabaseGuard, RolesGuard)
export class BillingController {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Get current usage for a feature
   */
  @Get('usage/current')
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
    } catch {
      // Table may not exist, return 0
      return { current_value: 0 };
    }
  }

  /**
   * Increment usage counter
   */
  @Post('usage/increment')
  async incrementUsage(
    @Request() req: AuthenticatedRequest,
    @Body() data: { tenantId?: string; featureKey: string; increment: number },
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
    } catch {
      // Table may not exist - still return success for development
      return { success: true, note: 'Usage tracking not configured' };
    }
  }

  /**
   * Get usage summary for a tenant
   */
  @Get('usage/summary')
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
    } catch {
      return [];
    }
  }

  /**
   * Check rate limit
   */
  @Post('rate-limit/check')
  async checkRateLimit(
    @Request() req: AuthenticatedRequest,
    @Body() data: { operation: string; count: number },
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
    } catch {
      // No rate limiting if table doesn't exist
      return { allowed: true, limit };
    }
  }

  /**
   * Record usage after operation
   */
  @Post('usage/record')
  async recordUsage(
    @Request() req: AuthenticatedRequest,
    @Body() data: { operation: string; count: number },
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
    } catch {
      return { current: 0, limit, percent_used: 0, unlimited: !limit };
    }
  }
}
