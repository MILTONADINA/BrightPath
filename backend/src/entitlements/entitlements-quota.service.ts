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
import { tenantLocalMonthInstantBounds } from '../common/tenant-timezone.util';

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
    // INV-CONTRACT-008: check_quota_available exists in neither the applied
    // schema nor any migration. The applied Prisma policy below is therefore
    // canonical, not an error fallback hidden behind a guaranteed 404 RPC.
    const status = await this.checkQuotaFallback(
      tenantId,
      counterKey,
      increment,
    );

    const { periodEnd } = await tenantLocalMonthInstantBounds(
      this.prisma,
      tenantId,
    );
    return { ...status, period_end: periodEnd.toISOString() };
  }

  /**
   * Resolve quota state exclusively from applied-schema data.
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
    const { periodStart, periodEnd } = await tenantLocalMonthInstantBounds(
      this.prisma,
      tenantId,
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

  /** Best-effort write to the applied audit_logs contract. */
  logEntitlementDenial(
    tenantId: string,
    userId: string | null,
    featureKey: string,
    denialReason: string,
    requestedAction?: string,
    metadata?: Record<string, unknown>,
  ): Promise<void> {
    return insertEntitlementDenial(this.prisma, this.logger, {
      tenant_id: tenantId,
      user_id: userId,
      feature_key: featureKey,
      denial_reason: denialReason,
      requested_action: requestedAction,
      metadata: metadata || {},
    });
  }
}
