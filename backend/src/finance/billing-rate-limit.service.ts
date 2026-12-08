import {
  HttpException,
  HttpStatus,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CheckRateLimitDto, RecordUsageDto } from './dto/billing.dto';
import { tenantLocalMonthInstantBounds } from '../common/tenant-timezone.util';
import {
  usageCounterBigInt,
  usageCounterNumber,
} from './usage-counter-value.helper';
import { financeForbidden } from './finance-refusal';

const DEFAULT_OPERATION_LIMIT = 100;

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

  /**
   * INV-CONC-043: check and reserve MUST apply the same limit. Unknown
   * operations fall back to the default quota on both paths.
   */
  private limitFor(operation: string): number {
    return Object.prototype.hasOwnProperty.call(this.limits, operation)
      ? this.limits[operation]
      : DEFAULT_OPERATION_LIMIT;
  }

  async checkRateLimit(tenantId: string | undefined, data: CheckRateLimitDto) {
    if (!tenantId) throw financeForbidden('No tenant context');

    const limit = this.limitFor(data.operation);

    try {
      const { periodStart } = await tenantLocalMonthInstantBounds(
        this.prisma,
        tenantId,
      );
      const result = await this.prisma.$queryRaw<
        Array<{ current_value: bigint }>
      >`
        SELECT current_value FROM usage_counters
        WHERE tenant_id = ${tenantId}
        AND counter_key = ${data.operation}
        AND period_start = ${periodStart}
        LIMIT 1
      `;
      const currentUsage = usageCounterBigInt(result?.[0]?.current_value ?? 0n);
      const exactLimit = BigInt(limit);
      const requested = BigInt(data.count);
      const available =
        currentUsage >= exactLimit ? 0 : Number(exactLimit - currentUsage); // justified: usage-counter difference bounded by the small configured quota, not money.

      if (currentUsage + requested <= exactLimit)
        return { allowed: true, available, limit };

      return {
        allowed: false,
        available: Math.max(0, available),
        limit,
        reason: `Quota exceeded for ${data.operation}. Limit: ${limit} per month.`,
      };
    } catch (error) {
      this.logger.error(
        `checkRateLimit failed tenant=${tenantId} operation=${data.operation} count=${data.count}`,
        (error as Error)?.stack || (error as Error)?.message || error,
      );
      throw new ServiceUnavailableException('Usage quota is unavailable');
    }
  }

  async recordUsage(tenantId: string | undefined, data: RecordUsageDto) {
    // Usage is reserved before the billable effect. Missing tenant context is
    // a 403, never a successful no-op.
    if (!tenantId) throw financeForbidden('No tenant context');

    try {
      const { periodStart, periodEnd } = await tenantLocalMonthInstantBounds(
        this.prisma,
        tenantId,
      );
      const limit = this.limitFor(data.operation);
      // INV-CONC-043: a reservation larger than the whole quota can never fit,
      // so refuse it on the same terms as checkRateLimit.
      if (data.count > limit) throw this.quotaExceeded(data.operation, limit);
      const result = await this.prisma.$executeRaw`
        INSERT INTO usage_counters (tenant_id, counter_key, current_value, period_start, period_end)
        SELECT ${tenantId}, ${data.operation}, ${data.count},
               ${periodStart}, ${periodEnd}
        WHERE ${data.count} <= ${limit}
        ON CONFLICT (tenant_id, counter_key, period_start)
        DO UPDATE SET current_value = usage_counters.current_value + ${data.count}
          WHERE usage_counters.current_value + ${data.count} <= ${limit}
      `;
      if (result === 0) throw this.quotaExceeded(data.operation, limit);
      return { success: true };
    } catch (error) {
      if (error instanceof HttpException) throw error;
      this.logger.error(
        'recordUsage failed',
        (error as Error)?.message || error,
      );
      throw new ServiceUnavailableException('Usage could not be recorded');
    }
  }

  private quotaExceeded(operation: string, limit: number): HttpException {
    return new HttpException(
      `Quota exceeded for ${operation}. Limit: ${limit} per month.`,
      HttpStatus.TOO_MANY_REQUESTS,
    );
  }

  async getUsageStats(tenantId: string | undefined, operation?: string) {
    if (!tenantId) throw financeForbidden('No tenant context');

    const limit = operation ? this.limits[operation] || null : null;

    try {
      const { periodStart } = await tenantLocalMonthInstantBounds(
        this.prisma,
        tenantId,
      );
      const result = await this.prisma.$queryRaw<
        Array<{ current_value: bigint }>
      >`
        SELECT current_value FROM usage_counters
        WHERE tenant_id = ${tenantId}
        AND counter_key = ${operation}
        AND period_start = ${periodStart}
        LIMIT 1
      `;
      const current = usageCounterNumber(result?.[0]?.current_value ?? 0n);
      const percentUsed = limit ? Math.round((current / limit) * 100) : 0; // justified: dimensionless usage percentage over exact counters.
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
