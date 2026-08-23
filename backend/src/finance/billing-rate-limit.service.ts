import {
  ForbiddenException,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CheckRateLimitDto, RecordUsageDto } from './dto/billing.dto';
import { tenantLocalMonthBounds } from '../common/tenant-timezone.util';

/**
 * Billing Rate Limit Service (extracted from BillingRateLimitController)
 * Owns the usage-metering business logic: reads/writes the usage_counters
 * table via raw Prisma SQL and applies the per-operation limits map.
 */
@Injectable()
export class BillingRateLimitService {
  private readonly logger = new Logger(BillingRateLimitService.name);

  private readonly limits: Record<string, number> = {
    bulk_import: 1000,
    invite_send: 100,
    export: 50,
    message_send: 500,
  };

  constructor(private readonly prisma: PrismaService) {}

  async checkRateLimit(tenantId: string | undefined, data: CheckRateLimitDto) {
    if (!tenantId) return { allowed: true };

    const limit = this.limits[data.operation] || 100;

    try {
      const { monthStart } = await tenantLocalMonthBounds(
        this.prisma,
        tenantId,
      );
      const result = await this.prisma.$queryRaw<
        Array<{ current_value: number }>
      >`
        SELECT current_value FROM usage_counters
        WHERE tenant_id = ${tenantId}
        AND counter_key = ${data.operation}
        AND period_start = ${monthStart}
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
      // Availability first: an infra blip must not block all billing traffic.
      // But `degraded` keeps "we could not check" distinguishable from a
      // confident under-quota allow, for callers and for monitoring.
      this.logger.error(
        `checkRateLimit failed (degraded-open) tenant=${tenantId} operation=${data.operation} count=${data.count}`,
        (error as Error)?.stack || (error as Error)?.message || error,
      );
      return {
        allowed: true,
        limit,
        degraded: true,
        reason: 'Quota could not be verified — usage counters unavailable.',
      };
    }
  }

  async recordUsage(tenantId: string | undefined, data: RecordUsageDto) {
    // SG-29/BDB-12: missing tenant context is a 403, not 200+success:false
    // (portal recordUsage treats any failure as non-critical and swallows it).
    if (!tenantId) throw new ForbiddenException('No tenant context');

    try {
      const { monthStart, nextMonthStart } = await tenantLocalMonthBounds(
        this.prisma,
        tenantId,
      );
      await this.prisma.$executeRaw`
        INSERT INTO usage_counters (tenant_id, counter_key, current_value, period_start, period_end)
        VALUES (${tenantId}, ${data.operation}, ${data.count},
                ${monthStart}, ${nextMonthStart})
        ON CONFLICT (tenant_id, counter_key, period_start)
        DO UPDATE SET current_value = usage_counters.current_value + ${data.count}
      `;
      return { success: true };
    } catch (error) {
      this.logger.error(
        'recordUsage failed',
        (error as Error)?.message || error,
      );
      throw new ServiceUnavailableException('Usage could not be recorded');
    }
  }

  async getUsageStats(tenantId: string | undefined, operation?: string) {
    if (!tenantId)
      return { current: 0, limit: null, percent_used: 0, unlimited: true };

    const limit = operation ? this.limits[operation] || null : null;

    try {
      const { monthStart } = await tenantLocalMonthBounds(
        this.prisma,
        tenantId,
      );
      const result = await this.prisma.$queryRaw<
        Array<{ current_value: number }>
      >`
        SELECT current_value FROM usage_counters
        WHERE tenant_id = ${tenantId}
        AND counter_key = ${operation}
        AND period_start = ${monthStart}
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
      throw new ServiceUnavailableException('Usage statistics are unavailable');
    }
  }
}
