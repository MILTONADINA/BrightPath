import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { PaymentProviderQueryService } from './payment-provider-query.service';
import { PaymentCleanupResolverService } from './payment-cleanup-resolver.service';
import { FinanceGatewaySettingsService } from './finance-gateway-settings.service';
import {
  processStaleFeePaymentBatch,
  StaleFeePayment,
} from './payment-cleanup-fee-batch.helper';
import { reconcileStaleSubscriptionPayments } from './payment-cleanup-subscriptions.helper';

/**
 * Resolves stale PENDING payments that never received a callback.
 *
 * Runs every 5 minutes across both fee and subscription ledgers:
 * 1. Query the provider API for actual status (M-Pesa, MTN, Airtel, Stripe)
 * 2. If confirmed COMPLETED → update payment + invoice coverage
 * 3. If confirmed FAILED → mark the payment as failed
 * 4. If unknown/error → increment retry, check again next cycle
 * 5. After 5 retries → flag metadata.needs_review for human intervention
 */
@Injectable()
export class PaymentCleanupCoreService {
  private readonly logger = new Logger(PaymentCleanupCoreService.name);

  // Payments fetched + resolved per DB round-trip.
  private static readonly BATCH_SIZE = 50;

  // Hard ceiling on payments processed per cron run, so a pathological backlog
  // (or a query/provider that keeps returning the same rows) cannot run the
  // serverless function unbounded. At BATCH_SIZE=50 this is 20 batches.
  private static readonly MAX_PER_RUN = 1000;

  constructor(
    private readonly prisma: PrismaService,
    private readonly providerQuery: PaymentProviderQueryService,
    private readonly resolver: PaymentCleanupResolverService,
    private readonly gateways: FinanceGatewaySettingsService,
  ) {}

  // Triggered by Vercel Cron via GET /api/v1/internal/cron/payment-cleanup
  // (every 5 min). Drains the backlog in batches within a single run so a large
  // backlog is fully cleared, not nibbled one tick at a time. Loops until a
  // short batch (drained) or MAX_PER_RUN. Already-seen ids are excluded each
  // pass because still-pending payments would otherwise be re-fetched forever.
  async handleStalePendingPayments() {
    const tenMinutesAgo = new Date(Date.now() - 10 * 60 * 1000);
    const seenIds: string[] = [];

    while (seenIds.length < PaymentCleanupCoreService.MAX_PER_RUN) {
      const budget = PaymentCleanupCoreService.MAX_PER_RUN - seenIds.length;
      const take = Math.min(PaymentCleanupCoreService.BATCH_SIZE, budget);

      const stalePayments = (await this.prisma.payments.findMany({
        where: {
          status: 'pending',
          created_at: { lt: tenMinutesAgo },
          // R64: skip needs_review payments (permanently 'pending' via metadata)
          // — else they fill seenIds every run and starve fresh stale payments.
          NOT: { metadata: { path: ['needs_review'], equals: true } },
          ...(seenIds.length > 0 ? { id: { notIn: seenIds } } : {}),
        },
        select: {
          id: true,
          tenant_id: true,
          payment_reference: true,
          payment_method: true,
          created_at: true,
          metadata: true,
          invoice_id: true,
          amount: true,
        },
        take,
      })) as StaleFeePayment[];

      if (stalePayments.length === 0) break;

      for (const payment of stalePayments) seenIds.push(payment.id);

      await this.processBatch(stalePayments);

      // A short batch means the backlog is drained — stop without re-querying.
      if (stalePayments.length < take) break;
    }

    await reconcileStaleSubscriptionPayments(
      this.prisma,
      this.providerQuery,
      this.logger,
      tenMinutesAgo,
    );
  }

  private processBatch(stalePayments: StaleFeePayment[]) {
    return processStaleFeePaymentBatch(
      {
        prisma: this.prisma,
        providerQuery: this.providerQuery,
        resolver: this.resolver,
        gateways: this.gateways,
        logger: this.logger,
      },
      stalePayments,
    );
  }
}
