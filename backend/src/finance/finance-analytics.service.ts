import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { pct, computeCollectionRate, exactSum } from './finance-analytics.util';
import {
  netCompletedPaymentsByMethodExact,
  sumNetCompletedPaymentsExact,
} from './net-payment-analytics.helper';
import { analyticsScope } from './finance-analytics-scope.helper';
import {
  computePaymentAnalytics,
  EMPTY_PAYMENT_ANALYTICS,
} from './payment-analytics.helper';
import { PaymentAnalyticsQueryDto } from './dto/payment-analytics-query.dto';
import { tenantLocalMonthBounds } from '../common/tenant-timezone.util';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import {
  averageInvoiceQuery,
  monthlyRevenueQuery,
} from './finance-analytics-queries.helper';

/**
 * Finance dashboard analytics — aggregates over invoices/payments in the exact
 * shapes the portal subscription/finance dashboards consume. Tenant is resolved
 * from the caller, never trusted from the request, and every aggregate is
 * narrowed to ONE currency (see finance-analytics-scope.helper): these rows are
 * per-tenant AND per-denomination, so a sum over both is a number in no unit.
 * The unit travels back on each payload so the portal labels what was summed.
 */
@Injectable()
export class FinanceAnalyticsService {
  constructor(private readonly prisma: PrismaService) {}

  private scope(userId: string) {
    return analyticsScope(this.prisma, userId);
  }

  /** Net collections by settlement month (last 12) — MonthlyRevenueTrend[]. */
  async monthlyRevenue(userId: string, actorScope?: ActorOrganizationScope) {
    const s = await this.scope(userId);
    if (!s) return [];
    return monthlyRevenueQuery(this.prisma, s, actorScope);
  }

  /** Monthly recurring revenue — current vs previous month collected. */
  async mrr(userId: string, actorScope?: ActorOrganizationScope) {
    const s = await this.scope(userId);
    if (!s)
      return {
        currency: null,
        current_mrr: '0.00',
        previous_mrr: '0.00',
        growth_percentage: 0,
      };
    // R120-27 / INV-TIME-001. Two defects lived in `new Date(now.getFullYear(),
    // now.getMonth(), 1)`:
    //  (a) that is the SERVER's month start (UTC on Vercel), while every
    //      payment write stamps payments.payment_date — a @db.Date — with the
    //      TENANT-local calendar date (payments-write.service.ts:156 and the
    //      six gateway/bank helpers). The two disagreed by the tenant's UTC
    //      offset, so from 21:00 EAT on the 31st the "Collected this month"
    //      tile read ~0 for three hours while previous_mrr still showed the
    //      month that had just ended, and symmetrically for the first three
    //      hours of the new month.
    //  (b) the current-month call passed NO upper bound while the
    //      previous-month call — in the same expression — did, so a payment
    //      keyed to a mistyped future year (accepted by @IsDateString) was
    //      counted in current_mrr every month until that date arrived, and
    //      never in previous_mrr, skewing growth_percentage too.
    // Tenant-local month bounds at UTC midnight match the @db.Date column on
    // both sides, and the window is now half-open on BOTH calls.
    const { monthStart, nextMonthStart, prevMonthStart } =
      await tenantLocalMonthBounds(this.prisma, s.tenantId);
    const [currentMrr, previousMrr] = await Promise.all([
      sumNetCompletedPaymentsExact(this.prisma, {
        tenantId: s.tenantId,
        currency: s.currency,
        actorScope,
        paymentDateGte: monthStart,
        paymentDateLt: nextMonthStart,
      }),
      sumNetCompletedPaymentsExact(this.prisma, {
        tenantId: s.tenantId,
        currency: s.currency,
        actorScope,
        paymentDateGte: prevMonthStart,
        paymentDateLt: monthStart,
      }),
    ]);
    return {
      currency: s.currency,
      current_mrr: currentMrr.toFixed(2),
      previous_mrr: previousMrr.toFixed(2),
      growth_percentage: pct(currentMrr.minus(previousMrr), previousMrr),
    };
  }

  /** Average + median invoice amount. */
  async avgInvoice(userId: string, actorScope?: ActorOrganizationScope) {
    const s = await this.scope(userId);
    if (!s)
      return {
        currency: null,
        average_amount: '0.00',
        median_amount: '0.00',
        total_invoices: 0,
      };
    return averageInvoiceQuery(this.prisma, s, actorScope);
  }

  /** Collection rate — collected / invoiced over real invoices only. */
  async collectionRate(userId: string, actorScope?: ActorOrganizationScope) {
    const s = await this.scope(userId);
    if (!s)
      return {
        currency: null,
        collection_rate: 0,
        total_invoiced: '0.00',
        total_collected: '0.00',
      };
    return {
      currency: s.currency,
      ...(await computeCollectionRate(
        this.prisma,
        s.tenantId,
        s.currency,
        actorScope,
      )),
    };
  }

  /** Payment distribution by method — PaymentMethodDistribution[]. */
  async paymentMethods(userId: string, actorScope?: ActorOrganizationScope) {
    const s = await this.scope(userId);
    if (!s) return [];
    // Method rollup: only settled rows (mirrors mrr) so pending/failed don't inflate.
    const groups = await netCompletedPaymentsByMethodExact(this.prisma, {
      tenantId: s.tenantId,
      currency: s.currency,
      actorScope,
    });
    const total = exactSum(groups.map((group) => group.amount));
    return groups.map((g) => ({
      method: g.method,
      currency: s.currency,
      count: g.count,
      total_amount: g.amount.toFixed(2),
      percentage: pct(g.amount, total),
    }));
  }

  /** Payment analytics summary — PaymentAnalytics, optionally windowed. */
  async paymentAnalytics(
    userId: string,
    range?: PaymentAnalyticsQueryDto,
    actorScope?: ActorOrganizationScope,
  ) {
    const s = await this.scope(userId);
    if (!s) return EMPTY_PAYMENT_ANALYTICS;
    return computePaymentAnalytics(this.prisma, s, range, actorScope);
  }
}
