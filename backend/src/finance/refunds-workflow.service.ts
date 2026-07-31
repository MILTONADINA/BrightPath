import {
  Injectable,
  NotFoundException,
  BadRequestException,
  Inject,
  forwardRef,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { reverseRefundAcrossAllocations } from './refund-allocation-reversal.helper';
import { claimPendingRefund } from './refund-claim';
import { AuditService } from '../audit/audit.service';
import {
  lockRefundPayment,
  mintCreditNote,
  recordManualRefundOnPayment,
} from './refund-payment-state.helper';

@Injectable()
export class RefundsWorkflowService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(forwardRef(() => AuditService))
    private readonly auditService: AuditService,
  ) {}

  /**
   * Approve a pending refund.
   */
  async approve(id: string, tenantId: string, approverId: string) {
    const refund = await this.prisma.refunds.findFirst({
      where: { id, tenant_id: tenantId, deleted_at: null },
    });
    if (!refund) throw new NotFoundException('Refund not found');
    if (refund.status !== 'pending') {
      throw new BadRequestException(
        `Cannot approve refund with status '${refund.status}'. Only pending refunds can be approved.`,
      );
    }

    // TOCTOU: the status check above is advisory. Atomic compare-and-set on the
    // source state — see claimPendingRefund (409 on a concurrent decision).
    const updated = await claimPendingRefund(this.prisma, id, tenantId, {
      status: 'approved',
      approved_by: approverId,
      updated_at: new Date(),
    });

    this.auditService.log({
      tenantId,
      userId: approverId,
      action: 'UPDATE',
      resourceType: 'Refund',
      resourceId: id,
      changes: { action: 'approve', previousStatus: 'pending' },
    });
    return updated;
  }

  /**
   * Reject a pending refund.
   */
  async reject(
    id: string,
    tenantId: string,
    approverId: string,
    reason?: string,
  ) {
    const refund = await this.prisma.refunds.findFirst({
      where: { id, tenant_id: tenantId, deleted_at: null },
    });
    if (!refund) throw new NotFoundException('Refund not found');
    if (refund.status !== 'pending') {
      throw new BadRequestException(
        `Cannot reject refund with status '${refund.status}'. Only pending refunds can be rejected.`,
      );
    }

    // TOCTOU: atomic compare-and-set on the source state — see approve().
    const updated = await claimPendingRefund(this.prisma, id, tenantId, {
      status: 'rejected',
      approved_by: approverId,
      reason: reason
        ? `${refund.reason} | Rejection: ${reason}`
        : refund.reason,
      updated_at: new Date(),
    });

    this.auditService.log({
      tenantId,
      userId: approverId,
      action: 'UPDATE',
      resourceType: 'Refund',
      resourceId: id,
      changes: {
        action: 'reject',
        previousStatus: 'pending',
        rejectionReason: reason,
      },
    });
    return updated;
  }

  /**
   * Process an approved refund.
   */
  async process(id: string, tenantId: string, processedBy: string) {
    return this.prisma.$transaction(async (tx) => {
      const refund = await tx.refunds.findFirst({
        where: { id, tenant_id: tenantId, deleted_at: null },
        include: { payments: true },
      });
      if (!refund) throw new NotFoundException('Refund not found');
      if (refund.status !== 'approved') {
        throw new BadRequestException(
          `Cannot process refund with status '${refund.status}'. Only approved refunds can be processed.`,
        );
      }
      const payment = await lockRefundPayment(tx, tenantId, refund.payment_id);

      // Atomic terminal transition: flip approved→processed only if still
      // 'approved'. Under concurrency the row lock serializes the two callers;
      // the loser sees count 0 and bails BEFORE reversing the invoice, so the
      // reversal is exactly-once even at Read-Committed isolation.
      const claimed = await tx.refunds.updateMany({
        where: { id, tenant_id: tenantId, status: 'approved' },
        data: {
          status: 'processed',
          processed_date: new Date(),
          updated_at: new Date(),
        },
      });
      if (claimed.count === 0) {
        throw new BadRequestException(
          'Refund was already processed by a concurrent request',
        );
      }
      const updated = await tx.refunds.findFirst({
        where: { id, tenant_id: tenantId },
      });

      // Reverse the refunded amount from the linked invoice's paid total.
      // Previously the refund was marked 'processed' but the invoice balance
      // and collected revenue were never reversed — permanently overstating
      // revenue and leaving the invoice falsely "paid". The atomic claim above
      // + this transaction make the reversal exactly-once.
      // Reverse the refunded amount from the linked invoice's paid total via
      // the shared primitive both refund paths use (atomic DECREMENT guarded by
      // `amount_paid: { gte }` so it can't underflow, then recompute status).
      // The atomic approved→processed claim above makes the reversal exactly-once.
      const refundAmount = Math.round(Number(refund.amount ?? 0) * 100) / 100;
      await mintCreditNote(tx, tenantId, refund, refundAmount, processedBy);
      // R79: reverse against the invoice(s) the payment was ACTUALLY credited
      // to. A multi-invoice reconciled payment records its split in
      // metadata.invoice_allocations, not in the scalar invoice_id, so the old
      // single-invoice reversal silently reversed NOTHING (refunded cash stayed
      // booked as collected revenue) or over-reversed invoice #1.
      const invoiceBalanceReversed = await reverseRefundAcrossAllocations(
        tx,
        tenantId,
        payment,
        refundAmount,
      );
      // On success the helper also advances payment.metadata's exact per-invoice
      // reversal state; recordManualRefundOnPayment persists it in this same tx.
      // R79: a refund whose credit could not be reversed must NOT commit as
      // processed — that is exactly how cash left the school while the invoice
      // still read "paid". Roll the whole transaction back instead.
      if (!invoiceBalanceReversed) {
        throw new BadRequestException(
          'Refund could not be reversed against the original invoice(s); the payment may already be reversed or its allocations are inconsistent. No refund was recorded.',
        );
      }
      const paymentRefundState = await recordManualRefundOnPayment(
        tx,
        tenantId,
        payment,
      );

      this.auditService.log({
        tenantId,
        userId: processedBy,
        action: 'UPDATE',
        resourceType: 'Refund',
        resourceId: id,
        changes: {
          action: 'process',
          previousStatus: 'approved',
          amount: Number(refund.amount),
          paymentId: refund.payment_id,
          invoiceBalanceReversed,
          cumulativeRefunded: paymentRefundState.cumulativeAmount,
          fullyRefunded: paymentRefundState.fullyRefunded,
        },
      });
      return updated;
    });
  }
}
