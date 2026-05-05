import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
  Inject,
  forwardRef,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { Prisma } from '@prisma/client';
import { PaymentsQueryService } from './payments-query.service';
import { PaymentsPlansService } from './payments-plans.service';

@Injectable()
export class PaymentsService {
  constructor(
    private prisma: PrismaService,
    @Inject(forwardRef(() => AuditService)) private auditService: AuditService,
    private query: PaymentsQueryService,
    private plans: PaymentsPlansService,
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

      return tx.payments.create({ data: { ...data, tenant_id: tenantId } });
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

      await tx.payments.update({
        where: { id: paymentId },
        data: {
          payment_reference: receiptNumber,
          status: 'completed',
          payment_date: new Date(),
        },
      });

      const invoice = payment.invoices;
      const newPaidAmount =
        Math.round(
          ((Number(invoice.amount_paid) || 0) + (Number(payment.amount) || 0)) *
            100,
        ) / 100;
      const newStatus =
        newPaidAmount >=
        Math.round((Number(invoice.total_amount) || 0) * 100) / 100
          ? 'paid'
          : 'partial';

      await tx.invoices.update({
        where: { id: invoice.id },
        data: { amount_paid: newPaidAmount, status: newStatus },
      });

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

  // Delegated query methods
  findAll(
    userId: string,
    studentId?: string,
    status?: string,
    method?: string,
  ) {
    return this.query.findAll(userId, studentId, status, method);
  }
  findOne(userId: string, id: string) {
    return this.query.findOne(userId, id);
  }
  update(
    userId: string,
    id: string,
    data: Prisma.paymentsUncheckedUpdateInput,
  ) {
    return this.query.update(userId, id, data);
  }
  findRecent(userId: string, limit: number) {
    return this.query.findRecent(userId, limit);
  }
  findUnmatched(userId: string) {
    return this.query.findUnmatched(userId);
  }
  getPaymentsByMethod(userId: string, startDate?: string, endDate?: string) {
    return this.query.getPaymentsByMethod(userId, startDate, endDate);
  }
  verifyReceiptUniqueness(receiptNumber: string, tenantId: string) {
    return this.query.verifyReceiptUniqueness(receiptNumber, tenantId);
  }
  createPaymentPlan(
    tenantId: string,
    data: Parameters<PaymentsPlansService['createPaymentPlan']>[1],
  ) {
    return this.plans.createPaymentPlan(tenantId, data);
  }
}
