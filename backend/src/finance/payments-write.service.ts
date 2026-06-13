import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
  Inject,
  forwardRef,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { creditInvoice } from './credit-invoice';
import { AuditService } from '../audit/audit.service';
import { Prisma } from '@prisma/client';

@Injectable()
export class PaymentsWriteService {
  constructor(
    private prisma: PrismaService,
    @Inject(forwardRef(() => AuditService)) private auditService: AuditService,
  ) {}

  async create(userId: string, data: Prisma.paymentsUncheckedCreateInput) {
    const user = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    if (!user?.tenant_id)
      throw new ForbiddenException('User does not have a tenant assigned');

    const tenantId = user.tenant_id;

    const payment = await this.prisma.$transaction(async (tx) => {
      if (data.invoice_id) {
        const invoice = await tx.invoices.findFirst({
          where: {
            id: data.invoice_id,
            tenant_id: tenantId,
            deleted_at: null,
          },
        });
        if (!invoice)
          throw new NotFoundException('Invoice not found or has been deleted');
        const totalPaid =
          Math.round(Number(invoice.amount_paid ?? 0) * 100) / 100;
        const totalAmount =
          Math.round(Number(invoice.total_amount ?? 0) * 100) / 100;
        const outstanding = Math.round((totalAmount - totalPaid) * 100) / 100;
        if (
          Math.round(Number(data.amount) * 100) / 100 > outstanding &&
          outstanding >= 0
        ) {
          throw new BadRequestException(
            `Payment amount (${Number(data.amount)}) exceeds outstanding balance (${outstanding}). Maximum payable: ${outstanding}`,
          );
        }
      }

      if (data.receipt_number) {
        const existingReceipt = await tx.payments.findFirst({
          where: {
            receipt_number: data.receipt_number,
            tenant_id: tenantId,
            deleted_at: null,
          },
        });
        if (existingReceipt) {
          throw new BadRequestException(
            `Duplicate receipt: a payment with receipt '${data.receipt_number}' already exists`,
          );
        }
      }

      if (data.payment_reference) {
        const existing = await tx.payments.findFirst({
          where: {
            payment_reference: data.payment_reference,
            tenant_id: tenantId,
          },
          select: { id: true },
        });
        if (existing) {
          throw new BadRequestException(
            `Duplicate payment: a payment with reference '${data.payment_reference}' already exists`,
          );
        }
      }

      const created = await tx.payments.create({
        data: { ...data, tenant_id: tenantId },
      });

      // A completed payment recorded against an invoice must credit it, or the
      // invoice's amount_paid/status silently drift from the money received.
      if (data.invoice_id && created.status === 'completed') {
        await creditInvoice(tx, tenantId, data.invoice_id, created.amount);
      }

      return created;
    });

    this.auditService.log({
      tenantId,
      userId,
      action: 'CREATE',
      resourceType: 'Payment',
      resourceId: payment.id,
      changes: {
        amount: data.amount,
        invoiceId: data.invoice_id,
        method: data.payment_method,
      },
    });

    return payment;
  }

  async reconcile(userId: string, paymentId: string, receiptNumber: string) {
    const user = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    if (!user?.tenant_id)
      throw new ForbiddenException('User does not have a tenant assigned');
    const tenantId = user.tenant_id;

    return this.prisma.$transaction(async (tx) => {
      const payment = await tx.payments.findFirst({
        where: { id: paymentId, tenant_id: tenantId },
        include: { invoices: true },
      });
      if (!payment) throw new NotFoundException('Payment not found');
      if (payment.status === 'completed')
        return { success: true, message: 'Payment already reconciled' };
      if (!payment.invoices)
        throw new BadRequestException('Payment is not linked to an invoice');

      // R9-08: the line above is a stale-read guard, not a claim. Under
      // Read-Committed (Prisma default) two concurrent reconcile() calls for the
      // same pending payment both read status !== 'completed' and would each call
      // the additive creditInvoice() → double-credit. Claim the pending→completed
      // transition with a status-guarded updateMany (compare-and-set) and only
      // credit on the winning claim — exactly-once, mirroring
      // reconciliation-matching.service.ts:151-155 and refunds-workflow.service.ts.
      const claimed = await tx.payments.updateMany({
        where: {
          id: paymentId,
          tenant_id: tenantId,
          status: { not: 'completed' },
        },
        data: {
          payment_reference: receiptNumber,
          status: 'completed',
          payment_date: new Date(),
        },
      });
      if (claimed.count === 0)
        return { success: true, message: 'Payment already reconciled' };

      const newStatus = await creditInvoice(
        tx,
        tenantId,
        payment.invoices.id,
        payment.amount,
      );

      this.auditService.log({
        tenantId,
        userId,
        action: 'UPDATE',
        resourceType: 'Payment',
        resourceId: paymentId,
        changes: {
          action: 'reconcile',
          receiptNumber,
          newInvoiceStatus: newStatus,
        },
      });

      return { success: true };
    });
  }
}
