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
import { CheckRateLimitDto, RecordUsageDto } from './dto/billing.dto';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';

/**
 * Billing Rate Limit Controller (split from BillingController)
 * Handles rate limit checks, usage recording, and usage stats.
 */
@ApiTags('Finance - Billing')
@ApiBearerAuth('supabase-jwt')
@Controller('billing')
@SkipSubscription()
@UseGuards(SupabaseGuard, RolesGuard)
export class BillingRateLimitController {
  private readonly logger = new Logger(BillingRateLimitController.name);

  constructor(private readonly prisma: PrismaService) {}

  @Post('rate-limit/check')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER, UserRole.OWNER)
  @ApiOperation({ summary: 'Check if an operation is within its rate limit' })
  @ApiResponse({ status: 201, description: 'Rate limit check result returned' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async checkRateLimit(
    @Request() req: AuthenticatedRequest,
    @Body() data: CheckRateLimitDto,
  ) {
    const tenantId = req.user.tenant_id;
    if (!tenantId) return { allowed: true };

    const limits: Record<string, number> = {
      bulk_import: 1000,
      invite_send: 100,
      export: 50,
      message_send: 500,
    };
    const limit = limits[data.operation] || 100;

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

      if (currentUsage + data.count <= limit)
        return { allowed: true, available, limit };

      return {
        allowed: false,
        available: Math.max(0, available),
        limit,
        reason: `Quota exceeded for ${data.operation}. Limit: ${limit} per month.`,
      };
    } catch (error) {
      this.logger.error(
        'checkRateLimit failed',
        (error as Error)?.message || error,
      );
      return { allowed: true, limit };
    }
  }

  @Post('usage/record')
  @Roles(UserRole.ADMIN, UserRole.OWNER)
  @ApiOperation({ summary: 'Record usage after completing an operation' })
  @ApiResponse({ status: 201, description: 'Usage recorded' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async recordUsage(
    @Request() req: AuthenticatedRequest,
    @Body() data: RecordUsageDto,
  ) {
    const effectiveTenantId = req.user.tenant_id;
    if (!effectiveTenantId) return { success: false, error: 'No tenant ID' };

    try {
      await this.prisma.$executeRaw`
        INSERT INTO usage_counters (tenant_id, counter_key, current_value, period_start, period_end)
        VALUES (${effectiveTenantId}, ${data.operation}, ${data.count},
                date_trunc('month', NOW()), (date_trunc('month', NOW()) + INTERVAL '1 month - 1 day'))
        ON CONFLICT (tenant_id, counter_key, period_start)
        DO UPDATE SET current_value = usage_counters.current_value + ${data.count}
      `;
      return { success: true };
    } catch (error) {
      this.logger.error(
        'recordUsage failed',
        (error as Error)?.message || error,
      );
      return { success: true, note: 'Usage tracking not configured' };
    }
  }

  @Get('usage/stats')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.OWNER)
  @ApiOperation({ summary: 'Get usage statistics for an operation' })
  @ApiResponse({ status: 200, description: 'Usage stats returned' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async getUsageStats(
    @Request() req: AuthenticatedRequest,
    @Query('operation') operation?: string,
  ) {
    const tenantId = req.user.tenant_id;
    if (!tenantId)
      return { current: 0, limit: null, percent_used: 0, unlimited: true };

    const limits: Record<string, number> = {
      bulk_import: 1000,
      invite_send: 100,
      export: 50,
      message_send: 500,
    };
    const limit = operation ? limits[operation] || null : null;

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
      this.logger.error(
        'getUsageStats failed',
        (error as Error)?.message || error,
      );
      return { current: 0, limit, percent_used: 0, unlimited: !limit };
    }
  }
}
