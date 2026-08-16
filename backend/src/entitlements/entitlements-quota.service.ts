import {
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { SupabaseService } from '../supabase/supabase.service';
import { PrismaService } from '../prisma/prisma.service';
import { QuotaStatus } from './entitlements.service';
import {
  assertQuotaAllowed,
  insertEntitlementDenial,
  resolveQuotaFallback,
} from './entitlements-quota-limit.helper';
import { incrementEntitlementUsage } from './entitlements-quota-usage.helper';
import { canonicalQuotaKey, isSeatQuotaKey } from './quota-counter-key';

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
    counterKey = canonicalQuotaKey(counterKey);
    if (isSeatQuotaKey(counterKey)) {
      return this.checkQuotaFallback(tenantId, counterKey, increment);
    }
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

  /**
   * The RPC does not exist in supabase/migrations, so this fallback is the
   * de-facto implementation for counters without a configured RPC result.
   * Seat checks resolve the tenant's stored student/staff caps directly.
   */
  private checkQuotaFallback(
    tenantId: string,
    counterKey: string,
    increment: number,
  ): Promise<QuotaStatus> {
    return resolveQuotaFallback(
      this.prisma,
      tenantId,
      counterKey,
      increment,
      this.logger,
    );
  }

  /**
   * ENFORCEMENT entry point for creation paths: throws the canonical 403
   * DomainException (QUOTA.STUDENTS_LIMIT / QUOTA.STAFF_LIMIT) when the tenant's
   * configured quota would be exceeded, resolves with the status otherwise.
   * A tenant with no configured cap fails OPEN and is never blocked.
   * Student/staff creation paths enforce the same caps inside their write
   * transactions; this method remains the advisory/status entry point.
   */
  async enforceQuotaForCreate(
    tenantId: string,
    counterKey: string,
    increment: number = 1,
    userId: string | null = null,
  ): Promise<QuotaStatus> {
    const status = await this.checkQuotaAvailable(
      tenantId,
      counterKey,
      increment,
    );
    if (!status.allowed) {
      // Denial audit is best-effort — it must never mask the 403 itself.
      try {
        await this.logEntitlementDenial(
          tenantId,
          userId,
          counterKey,
          status.reason ?? 'Plan quota exceeded',
          'create',
        );
      } catch {
        /* logged inside logEntitlementDenial */
      }
      assertQuotaAllowed(counterKey, status);
    }
    return status;
  }

  async incrementUsage(
    tenantId: string,
    counterKey: string,
    incrementBy: number = 1,
  ): Promise<void> {
    try {
      await this.incrementUsageRequired(tenantId, counterKey, incrementBy);
    } catch {
      // Existing post-operation metering callers remain best-effort. The
      // dedicated API uses incrementUsageRequired so it never acknowledges loss.
    }
  }

  incrementUsageRequired(
    tenantId: string,
    counterKey: string,
    incrementBy: number = 1,
  ): Promise<void> {
    return incrementEntitlementUsage(
      this.prisma,
      this.logger,
      tenantId,
      canonicalQuotaKey(counterKey),
      incrementBy,
    );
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

    if (error) {
      throw new ServiceUnavailableException(
        'Quota usage is temporarily unavailable',
      );
    }

    const usageData = data as { count_value?: number } | null;
    return usageData?.count_value || 0;
  }

  /** Checked insert (supabase-js never throws) — see helper for rationale. */
  logEntitlementDenial(
    tenantId: string,
    userId: string | null,
    featureKey: string,
    denialReason: string,
    requestedAction?: string,
    metadata?: Record<string, unknown>,
  ): Promise<void> {
    return insertEntitlementDenial(this.supabase.getClient(), this.logger, {
      tenant_id: tenantId,
      user_id: userId,
      feature_key: featureKey,
      denial_reason: denialReason,
      requested_action: requestedAction,
      metadata: metadata || {},
    });
  }
}
