import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  applyCleanupEntries,
  ResolvablePayment,
} from './payment-cleanup-resolution.helper';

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

    // Only entries whose per-payment CAS actually matched get an audit row. A
    // callback-resolved payment must not acquire a false auto_cleanup event.
    const audits = await applyCleanupEntries(
      this.prisma,
      this.logger,
      completedPayments,
      failedPayments,
      stillPendingPayments,
    );
    for (const { entry, status } of audits) {
      try {
        await this.logResolution(entry.payment, status, entry.retryCount);
      } catch (error) {
        // State is already committed independently. Surface the missing audit
        // row loudly without stopping unrelated resolution work.
        this.logger.error(
          `Payment cleanup audit failed for ${entry.payment.id}/${status}: ${String(error)}`,
        );
      }
    }
  }

  // newStatus is a free-text audit label on payment_history (no CHECK there).
  // 'needs_review' means the core flagged metadata.needs_review. Retry-limit
  // rows remain pending; provider-confirmed uncreditable cash is completed and
  // unlinked so it can enter the manual reconciliation/refund queue.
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
      // payment_history.deleted_at exists only in the desired Prisma model;
      // it is not in the applied production DDL yet. Prisma's default create
      // projection asks Postgres to return every scalar column, so keep this
      // unused result to an applied column until that migration lands.
      select: { id: true },
    });
  }
}
