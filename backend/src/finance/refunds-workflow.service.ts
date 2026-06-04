import {
  Injectable,
  NotFoundException,
  BadRequestException,
  Inject,
  forwardRef,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { invoiceStatusForPaid } from './invoice-status';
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

    const updated = await this.prisma.refunds.update({
      where: { id },
      data: {
        status: 'approved',
        approved_by: approverId,
        updated_at: new Date(),
      },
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

    const updated = await this.prisma.refunds.update({
      where: { id },
      data: {
        status: 'rejected',
        approved_by: approverId,
        reason: reason
          ? `${refund.reason} | Rejection: ${reason}`
          : refund.reason,
        updated_at: new Date(),
      },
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
      if (invoiceId && refundAmount > 0) {
        const invoice = await tx.invoices.findFirst({
          where: { id: invoiceId, tenant_id: tenantId },
        });
        if (invoice) {
          const newPaid =
            Math.round(
              Math.max(0, (Number(invoice.amount_paid) || 0) - refundAmount) *
                100,
            ) / 100;
          const total =
            Math.round((Number(invoice.total_amount) || 0) * 100) / 100;
          const newStatus = invoiceStatusForPaid(newPaid, total);
          await tx.invoices.update({
            where: { id: invoice.id },
            data: { amount_paid: newPaid, status: newStatus },
          });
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
          invoiceBalanceReversed: Boolean(invoiceId && refundAmount > 0),
        },
      });
      return updated;
    });
  }
}
