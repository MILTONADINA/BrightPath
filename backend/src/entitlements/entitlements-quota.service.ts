import { Injectable, Logger } from '@nestjs/common';
import { SupabaseService } from '../supabase/supabase.service';
import { PrismaService } from '../prisma/prisma.service';
import { QuotaStatus } from './entitlements.service';

@Injectable()
export class EntitlementsQuotaService {
  private readonly logger = new Logger(EntitlementsQuotaService.name);

  constructor(
    private readonly supabase: SupabaseService,
    private readonly prisma: PrismaService,
  ) {}

  async checkQuotaAvailable(
    tenantId: string,
    counterKey: string,
    increment: number = 1,
  ): Promise<QuotaStatus> {
    const response = await this.supabase
      .getClient()
      .rpc('check_quota_available', {
        p_tenant_id: tenantId,
        p_counter_key: counterKey,
        p_increment: increment,
      });

    const { error } = response;
    const data = response.data as QuotaStatus | null;

    if (error) {
      this.logger.warn(
        `Quota RPC failed (${error.message}), using Prisma fallback`,
      );
      return this.checkQuotaFallback(tenantId, counterKey, increment);
    }

    return data!;
  }

  private async checkQuotaFallback(
    tenantId: string,
    counterKey: string,
    increment: number,
  ): Promise<QuotaStatus> {
    const STARTER_LIMIT = 100;
    let current = 0;

    if (counterKey === 'students_count') {
      current = await this.prisma.students.count({
        where: { tenant_id: tenantId, deleted_at: null },
      });
    }

    const available = Math.max(0, STARTER_LIMIT - current);
    return {
      allowed: current + increment <= STARTER_LIMIT,
      unlimited: false,
      limit: STARTER_LIMIT,
      current,
      available,
      percentUsed: Math.round((current / STARTER_LIMIT) * 100),
      reason:
        current + increment > STARTER_LIMIT
          ? 'Student limit reached'
          : undefined,
    };
  }

  async incrementUsage(
    tenantId: string,
    counterKey: string,
    incrementBy: number = 1,
  ): Promise<void> {
    const now = new Date();
    const periodStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const periodEnd = new Date(
      now.getFullYear(),
      now.getMonth() + 1,
      0,
      23,
      59,
      59,
    );

    // R69-01: atomic upsert instead of a read-then-add-then-write. The previous
    // select-then-update computed count_value in JS from a just-read snapshot and
    // filtered the UPDATE only by id, so two concurrent increments for the same
    // (tenant, counter, period) both read N and both wrote N+inc — one increment
    // silently lost, under-counting metered usage. ON CONFLICT does the add in a
    // single statement, race-free (mirrors finance/billing-rate-limit, which
    // increments this same table atomically). Same column set the prior INSERT
    // used, so NOT-NULL constraints are still satisfied; the (tenant_id,
    // counter_key, period_start) unique key is the one billing-rate-limit relies
    // on. NOTE: this writes count_value; billing writes current_value on the same
    // table — a pre-existing cross-subsystem column split, left as-is here.
    // Usage metering is best-effort: a counter write must never 500 the user's
    // actual operation (mirrors billing-rate-limit's swallow). Log + swallow.
    // (The usage_counters table is created by the accompanying migration;
    // before it is applied this swallow keeps the endpoint from 500ing.)
    try {
      await this.prisma.$executeRaw`
        INSERT INTO usage_counters (tenant_id, counter_key, count_value, period_start, period_end)
        VALUES (${tenantId}, ${counterKey}, ${incrementBy}, ${periodStart.toISOString()}, ${periodEnd.toISOString()})
        ON CONFLICT (tenant_id, counter_key, period_start)
        DO UPDATE SET count_value = usage_counters.count_value + ${incrementBy}
      `;
    } catch (error) {
      this.logger.error(
        `incrementUsage failed for ${counterKey}`,
        (error as Error)?.message || error,
      );
    }
  }

  async getCurrentUsage(tenantId: string, counterKey: string): Promise<number> {
    const now = new Date();
    const periodStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const periodEnd = new Date(
      now.getFullYear(),
      now.getMonth() + 1,
      0,
      23,
      59,
      59,
    );

    const { data, error } = await this.supabase
      .getClient()
      .from('usage_counters')
      .select('count_value')
      .eq('tenant_id', tenantId)
      .eq('counter_key', counterKey)
      .gte('period_start', periodStart.toISOString())
      .lte('period_end', periodEnd.toISOString())
      .maybeSingle();

    if (error) return 0;

    const usageData = data as { count_value?: number } | null;
    return usageData?.count_value || 0;
  }

  async logEntitlementDenial(
    tenantId: string,
    userId: string | null,
    featureKey: string,
    denialReason: string,
    requestedAction?: string,
    metadata?: Record<string, unknown>,
  ): Promise<void> {
    await this.supabase
      .getClient()
      .from('entitlement_denials')
      .insert({
        tenant_id: tenantId,
        user_id: userId,
        feature_key: featureKey,
        denial_reason: denialReason,
        requested_action: requestedAction,
        metadata: metadata || {},
      });
  }
}
