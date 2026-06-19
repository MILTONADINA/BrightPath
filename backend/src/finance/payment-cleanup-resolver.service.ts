import { Injectable, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { creditInvoice } from './credit-invoice';

/**
 * Shape of a stale payment that has been classified by the cleanup core and
 * is ready for the idempotent status-transition transaction.
 */
interface ResolvablePayment {
  payment: {
    id: string;
    tenant_id: string;
    payment_reference: string | null;
    payment_method: string | null;
    invoice_id: string | null;
    amount: Prisma.Decimal | number | null;
  };
  metadata: Record<string, unknown>;
  retryCount: number;
}

/**
 * Owns the write phase of the stale-payment cleanup job: the idempotent
 * $transaction that applies status transitions + invoice balance increments,
 * plus the post-transaction payment_history logging.
 *
 * The cleanup core handles the orchestration phases (find/partition/query
 * providers/classify) and hands the classified buckets to applyResolutions.
 */
@Injectable()
export class PaymentCleanupResolverService {
  private readonly logger = new Logger(PaymentCleanupResolverService.name);

  constructor(private readonly prisma: PrismaService) {}

  /**
   * Process all DB updates in an interactive transaction for idempotency.
   * Using an interactive transaction so we can check updateMany results
   * before incrementing invoice balances — prevents double-crediting if
   * a provider callback already processed the payment between the query
   * and this write.
   */
  async applyResolutions(
    completedPayments: ResolvablePayment[],
    failedPayments: ResolvablePayment[],
    stillPendingPayments: ResolvablePayment[],
  ) {
    if (
      completedPayments.length === 0 &&
      failedPayments.length === 0 &&
      stillPendingPayments.length === 0
    ) {
      return;
    }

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
            },
          },
        });

        // Only increment invoice if the payment was actually transitioned.
        // result.count === 0 means a callback already processed it.
        if (result.count > 0 && payment.invoice_id) {
          // Route through the canonical helper so amount_paid AND status are
          // recomputed together — a bare increment left a fully-paid invoice
          // stuck in 'pending'/'partial' (R4-19). Tenant-scoped to the
          // payment's own tenant.
          await creditInvoice(
            tx,
            payment.tenant_id,
            payment.invoice_id,
            payment.amount,
          );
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
            },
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
