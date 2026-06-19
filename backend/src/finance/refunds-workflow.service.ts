import {
  Injectable,
  NotFoundException,
  BadRequestException,
  Inject,
  forwardRef,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { setInvoiceStatusFromCurrentPaid } from './credit-invoice';
import { claimPendingRefund } from './refund-claim';
import { AuditService } from '../audit/audit.service';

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
      const refundAmount = Math.round(Number(refund.amount ?? 0) * 100) / 100;
      const invoiceId = refund.payments?.invoice_id;
      let invoiceBalanceReversed = false;
      if (invoiceId && refundAmount > 0) {
        // Atomic, tenant-scoped DECREMENT of the paid total, THEN derive the
        // status from the post-decrement amount (R10-09 sibling). The previous
        // absolute write (`amount_paid: newPaid`) computed both the new balance
        // and the status from a pre-read value: a credit landing concurrently
        // would be clobbered AND the status left stale. The conditional
        // `amount_paid: { gte: refundAmount }` guard keeps the decrement from
        // driving the balance negative; if it can't (already reversed below the
        // refund amount) we skip rather than under-flow.
        const decremented = await tx.invoices.updateMany({
          where: {
            id: invoiceId,
            tenant_id: tenantId,
            amount_paid: { gte: refundAmount },
          },
          data: { amount_paid: { decrement: refundAmount } },
        });
        if (decremented.count > 0) {
          await setInvoiceStatusFromCurrentPaid(tx, tenantId, invoiceId);
          invoiceBalanceReversed = true;
        }
      }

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
        },
      });
      return updated;
    });
  }
}
