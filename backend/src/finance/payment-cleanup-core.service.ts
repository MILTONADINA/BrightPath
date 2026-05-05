import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { PaymentProviderQueryService } from './payment-provider-query.service';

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
  ) {}

  @Cron(CronExpression.EVERY_5_MINUTES)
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

    // Process all DB updates in an interactive transaction for idempotency.
    // Using an interactive transaction so we can check updateMany results
    // before incrementing invoice balances — prevents double-crediting if
    // a provider callback already processed the payment between our query
    // and this write.
    if (
      completedPayments.length > 0 ||
      failedPayments.length > 0 ||
      stillPendingPayments.length > 0
    ) {
      await this.prisma.$transaction(async (tx) => {
        for (const { payment, metadata } of completedPayments) {
          // Idempotency guard: only transition payments still in 'pending' status.
          const result = await tx.payments.updateMany({
            where: { id: payment.id, status: 'pending' },
            data: {
              status: 'completed',
              metadata: {
                ...metadata,
                resolved_by: 'cleanup_job',
                resolved_at: new Date().toISOString(),
              } as unknown as Prisma.InputJsonValue,
            },
          });

          // Only increment invoice if the payment was actually transitioned.
          // result.count === 0 means a callback already processed it.
          if (result.count > 0 && payment.invoice_id) {
            await tx.invoices.update({
              where: { id: payment.invoice_id },
              data: { amount_paid: { increment: Number(payment.amount) } },
            });
            this.logger.log(
              `Payment ${payment.id} → COMPLETED (confirmed by provider)`,
            );
          } else if (result.count === 0) {
            this.logger.warn(
              `Payment ${payment.id} — skipped, no longer pending (already processed)`,
            );
          }
        }

        for (const { payment, metadata, retryCount } of failedPayments) {
          await tx.payments.updateMany({
            where: { id: payment.id, status: 'pending' },
            data: {
              status: 'failed',
              metadata: {
                ...metadata,
                cleanup_retries: retryCount + 1,
                failed_reason: 'Provider confirmed failure',
                resolved_at: new Date().toISOString(),
              } as unknown as Prisma.InputJsonValue,
            },
          });
          this.logger.log(
            `Payment ${payment.id} → FAILED (confirmed by provider)`,
          );
        }

        for (const { payment, metadata, retryCount } of stillPendingPayments) {
          await tx.payments.update({
            where: { id: payment.id },
            data: {
              metadata: { ...metadata, cleanup_retries: retryCount + 1 },
            },
          });
          this.logger.log(
            `Payment ${payment.id} — still pending, retry ${retryCount + 1}/5`,
          );
        }
      });

      // Log resolutions after the transaction succeeds
      await Promise.all([
        ...completedPayments.map(({ payment, retryCount }) =>
          this.logResolution(payment, 'completed', retryCount),
        ),
        ...failedPayments.map(({ payment, retryCount }) =>
          this.logResolution(payment, 'failed', retryCount),
        ),
      ]);
    }
  }

  async logResolution(
    payment: {
      id: string;
      tenant_id: string;
      payment_reference: string | null;
      payment_method: string | null;
    },
    newStatus: string,
    retryCount: number,
  ) {
    await this.prisma.payment_history.create({
      data: {
        tenant_id: payment.tenant_id,
        payment_id: payment.id,
        action: 'auto_cleanup',
        old_status: 'pending',
        new_status: newStatus,
        notes: `Cleanup job: ${payment.payment_method} ref=${payment.payment_reference}, retries=${retryCount}`,
      },
    });
  }
}
