import { Injectable, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { PaymentProviderQueryService } from './payment-provider-query.service';
import { PaymentCleanupResolverService } from './payment-cleanup-resolver.service';

// One stale payment as fetched below. Field types match what the resolver's
// applyResolutions accepts, so batches can be handed straight through.
type StalePayment = {
  id: string;
  tenant_id: string;
  payment_reference: string | null;
  payment_method: string | null;
  created_at: Date | null;
  metadata: Prisma.JsonValue;
  invoice_id: string | null;
  amount: Prisma.Decimal | number | null;
};

/**
 * Resolves stale PENDING payments that never received a callback.
 *
 * Runs every 5 minutes. For each stale payment:
 * 1. Query the provider API for actual status (M-Pesa, MTN, Airtel)
 * 2. If confirmed COMPLETED → update payment + fee balance
 * 3. If confirmed FAILED → mark as failed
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
      })) as StalePayment[];

      if (stalePayments.length === 0) return;

      for (const payment of stalePayments) seenIds.push(payment.id);

      await this.processBatch(stalePayments);

      // A short batch means the backlog is drained — stop without re-querying.
      if (stalePayments.length < take) return;
    }
  }

  private async processBatch(stalePayments: StalePayment[]) {
    this.logger.log(`Found ${stalePayments.length} stale PENDING payments`);

    // Separate payments that have exceeded retries (no HTTP call needed)
    const needsReviewPayments: typeof stalePayments = [];
    const toQuery: typeof stalePayments = [];

    for (const payment of stalePayments) {
      const metadata = (payment.metadata as Record<string, unknown>) || {};
      const retryCount = (metadata.cleanup_retries as number) || 0;
      // Already flagged — skip to stop re-flag/audit churn on every cron run.
      if (metadata.needs_review === true) continue;
      if (retryCount >= 5) {
        needsReviewPayments.push(payment);
      } else {
        toQuery.push(payment);
      }
    }

    // Flag for review via metadata ONLY (status stays 'pending'): the status
    // CHECK has no 'needs_review' (23514 aborts the cron), and 'failed' could
    // mislabel a paid customer whose provider callback was merely lost.
    if (needsReviewPayments.length > 0) {
      await Promise.all(
        needsReviewPayments.map(async (payment) => {
          const metadata = (payment.metadata as Record<string, unknown>) || {};
          const retryCount = (metadata.cleanup_retries as number) || 0;
          this.logger.warn(
            `Payment ${payment.id} → NEEDS_REVIEW after ${retryCount} retries`,
          );
          // CAS: skip if a callback already resolved it (no longer 'pending').
          const { count } = await this.prisma.payments.updateMany({
            where: { id: payment.id, status: 'pending' },
            data: {
              metadata: {
                ...metadata,
                cleanup_retries: retryCount,
                needs_review: true,
                review_reason: `provider status unknown after ${retryCount} retries`,
                reviewed_at: null,
              },
            },
          });
          // Audit the transition (parity with completed/failed) only when it
          // actually flipped; a 0-row CAS means a callback already resolved it.
          if (count > 0)
            await this.resolver.logResolution(
              payment,
              'needs_review',
              retryCount,
            );
        }),
      );
    }

    // Query providers sequentially (external HTTP calls are inherently sequential)
    // Then collect results for batched DB updates
    const completedPayments: {
      payment: (typeof stalePayments)[0];
      metadata: Record<string, unknown>;
      retryCount: number;
    }[] = [];
    const failedPayments: {
      payment: (typeof stalePayments)[0];
      metadata: Record<string, unknown>;
      retryCount: number;
    }[] = [];
    const stillPendingPayments: {
      payment: (typeof stalePayments)[0];
      metadata: Record<string, unknown>;
      retryCount: number;
    }[] = [];

    for (const payment of toQuery) {
      try {
        const metadata = (payment.metadata as Record<string, unknown>) || {};
        const retryCount = (metadata.cleanup_retries as number) || 0;

        const providerStatus = await this.providerQuery.queryProviderStatus(
          payment.payment_method,
          payment.payment_reference,
        );

        if (providerStatus === 'completed') {
          completedPayments.push({ payment, metadata, retryCount });
        } else if (providerStatus === 'failed') {
          failedPayments.push({ payment, metadata, retryCount });
        } else {
          stillPendingPayments.push({ payment, metadata, retryCount });
        }
      } catch (error) {
        this.logger.error(
          `Failed to resolve payment ${payment.id}: ${String(error)}`,
        );
      }
    }

    // Hand the classified buckets to the resolver, which owns the idempotent
    // write transaction (status transitions + invoice increments) and the
    // post-transaction payment_history logging.
    await this.resolver.applyResolutions(
      completedPayments,
      failedPayments,
      stillPendingPayments,
    );
  }
}
