import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { PaymentProviderQueryService } from './payment-provider-query.service';
import { PaymentCleanupResolverService } from './payment-cleanup-resolver.service';

/**
 * Resolves stale PENDING payments that never received a callback.
 *
 * Runs every 5 minutes. For each stale payment:
 * 1. Query the provider API for actual status (M-Pesa, MTN, Airtel)
 * 2. If confirmed COMPLETED → update payment + fee balance
 * 3. If confirmed FAILED → mark as failed
 * 4. If unknown/error → increment retry, check again next cycle
 * 5. After 5 retries → mark NEEDS_REVIEW for human intervention
 */
@Injectable()
export class PaymentCleanupCoreService {
  private readonly logger = new Logger(PaymentCleanupCoreService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly providerQuery: PaymentProviderQueryService,
    private readonly resolver: PaymentCleanupResolverService,
  ) {}

  // Triggered by Vercel Cron via GET /api/v1/internal/cron/payment-cleanup
  // (every 5 minutes). Was an in-process @Cron before the serverless migration.
  async handleStalePendingPayments() {
    const tenMinutesAgo = new Date(Date.now() - 10 * 60 * 1000);

    const stalePayments = await this.prisma.payments.findMany({
      where: {
        status: 'pending',
        created_at: { lt: tenMinutesAgo },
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
      take: 50,
    });

    if (stalePayments.length === 0) return;

    this.logger.log(`Found ${stalePayments.length} stale PENDING payments`);

    // Separate payments that have exceeded retries (no HTTP call needed)
    const needsReviewPayments: typeof stalePayments = [];
    const toQuery: typeof stalePayments = [];

    for (const payment of stalePayments) {
      const metadata = (payment.metadata as Record<string, unknown>) || {};
      const retryCount = (metadata.cleanup_retries as number) || 0;
      if (retryCount >= 5) {
        needsReviewPayments.push(payment);
      } else {
        toQuery.push(payment);
      }
    }

    // Batch-update all needs_review payments at once
    if (needsReviewPayments.length > 0) {
      await Promise.all(
        needsReviewPayments.map((payment) => {
          const metadata = (payment.metadata as Record<string, unknown>) || {};
          const retryCount = (metadata.cleanup_retries as number) || 0;
          this.logger.warn(
            `Payment ${payment.id} → NEEDS_REVIEW after ${retryCount} retries`,
          );
          return this.prisma.payments.update({
            where: { id: payment.id },
            data: {
              status: 'needs_review',
              metadata: {
                ...metadata,
                cleanup_retries: retryCount,
                resolved_at: new Date().toISOString(),
              },
            },
          });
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
