import { ConflictException, Injectable, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { creditInvoice } from './credit-invoice';

/** Stale payment classified by the cleanup core for idempotent resolution. */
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

  /** Apply guarded transitions and linked invoice credits in one transaction. */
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

    // Only entries whose CAS updateMany actually matched (count > 0) get an
    // audit row — a 0-row claim means a provider callback already resolved the
    // payment between the findMany and this tx, so logging would write a FALSE
    // 'auto_cleanup' event with a wrong old_status.
    const resolvedCompleted: ResolvablePayment[] = [];
    const resolvedFailed: ResolvablePayment[] = [];

    await this.prisma.$transaction(async (tx) => {
      for (const entry of completedPayments) {
        const { payment, metadata } = entry;
        // Idempotency guard: only transition payments still in 'pending' status.
        const result = await tx.payments.updateMany({
          where: {
            id: payment.id,
            tenant_id: payment.tenant_id,
            status: 'pending',
          },
          data: {
            status: 'completed',
            metadata: {
              ...metadata,
              resolved_by: 'cleanup_job',
              resolved_at: new Date().toISOString(),
            },
          },
        });

        if (result.count > 0) resolvedCompleted.push(entry);

        // Only increment invoice if the payment was actually transitioned.
        // result.count === 0 means a callback already processed it.
        if (result.count > 0 && payment.invoice_id) {
          // Route through the canonical helper so amount_paid AND status are
          // recomputed together — a bare increment left a fully-paid invoice
          // stuck in 'pending'/'partial' (R4-19). Tenant-scoped to the
          // payment's own tenant.
          const credited = await creditInvoice(
            tx,
            payment.tenant_id,
            payment.invoice_id,
            payment.amount,
          );
          if (credited === null) {
            throw new ConflictException(
              `Invoice ${payment.invoice_id} changed while payment ${payment.id} was completing; the cleanup transition was rolled back`,
            );
          }
          this.logger.log(
            `Payment ${payment.id} → COMPLETED (confirmed by provider)`,
          );
        } else if (result.count === 0) {
          this.logger.warn(
            `Payment ${payment.id} — skipped, no longer pending (already processed)`,
          );
        }
      }

      for (const entry of failedPayments) {
        const { payment, metadata, retryCount } = entry;
        const result = await tx.payments.updateMany({
          where: {
            id: payment.id,
            tenant_id: payment.tenant_id,
            status: 'pending',
          },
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
        // Skip the audit row when a callback already resolved this payment.
        if (result.count > 0) {
          resolvedFailed.push(entry);
          this.logger.log(
            `Payment ${payment.id} → FAILED (confirmed by provider)`,
          );
        } else {
          this.logger.warn(
            `Payment ${payment.id} — skipped, no longer pending (already processed)`,
          );
        }
      }

      for (const { payment, metadata, retryCount } of stillPendingPayments) {
        const result = await tx.payments.updateMany({
          where: {
            id: payment.id,
            tenant_id: payment.tenant_id,
            status: 'pending',
          },
          data: {
            metadata: { ...metadata, cleanup_retries: retryCount + 1 },
          },
        });
        if (result.count > 0) {
          this.logger.log(
            `Payment ${payment.id} — still pending, retry ${retryCount + 1}/5`,
          );
        } else {
          this.logger.warn(
            `Payment ${payment.id} — retry skipped, no longer pending`,
          );
        }
      }
    });

    // Log resolutions after the transaction succeeds — only for entries whose
    // CAS claim actually matched (count > 0), never for callback-resolved ones.
    await Promise.all([
      ...resolvedCompleted.map(({ payment, retryCount }) =>
        this.logResolution(payment, 'completed', retryCount),
      ),
      ...resolvedFailed.map(({ payment, retryCount }) =>
        this.logResolution(payment, 'failed', retryCount),
      ),
    ]);
  }

  // newStatus is a free-text audit label on payment_history (no CHECK there).
  // 'needs_review' means the core flagged metadata.needs_review — the payments
  // row itself stays 'pending' (chk_payments_status has no 'needs_review').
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
