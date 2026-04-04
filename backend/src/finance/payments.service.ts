import { Injectable, NotFoundException, BadRequestException, ForbiddenException, Inject, forwardRef } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { Prisma } from '@prisma/client';

@Injectable()
export class PaymentsService {
  constructor(
    private prisma: PrismaService,
    @Inject(forwardRef(() => AuditService)) private auditService: AuditService,
  ) {}

  async create(userId: string, data: Prisma.paymentsUncheckedCreateInput) {
    const user = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });

    if (!user?.tenant_id) {
      throw new ForbiddenException('User does not have a tenant assigned');
    }

    const tenantId = user.tenant_id;

    const payment = await this.prisma.$transaction(async (tx) => {
      // 1. Overpayment guard: if invoice_id is provided, check balance
      if (data.invoice_id) {
        const invoice = await tx.invoices.findFirst({
          where: { id: data.invoice_id as string, tenant_id: tenantId, deleted_at: null },
        });
        if (!invoice) {
          throw new NotFoundException('Invoice not found or has been deleted');
        }
        const totalPaid = Math.round(Number(invoice.amount_paid ?? 0) * 100) / 100;
        const totalAmount = Math.round(Number(invoice.total_amount ?? 0) * 100) / 100;
        const outstanding = Math.round((totalAmount - totalPaid) * 100) / 100;
        if (Math.round(Number(data.amount) * 100) / 100 > outstanding && outstanding >= 0) {
          throw new BadRequestException(
            `Payment amount (${data.amount}) exceeds outstanding balance (${outstanding}). Maximum payable: ${outstanding}`,
          );
        }
      }

      // 2. Receipt uniqueness: reject duplicate receipt_number within the same tenant
      if (data.receipt_number) {
        const existingReceipt = await tx.payments.findFirst({
          where: { receipt_number: data.receipt_number as string, tenant_id: tenantId, deleted_at: null },
        });
        if (existingReceipt) {
          throw new BadRequestException(`Duplicate receipt: a payment with receipt '${data.receipt_number}' already exists`);
        }
      }

      // 3. Idempotency: reject duplicate payment_reference within the same tenant
      if (data.payment_reference) {
        const existing = await tx.payments.findFirst({
          where: {
            payment_reference: data.payment_reference as string,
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

      // 4. Create the payment
      return tx.payments.create({
        data: {
          ...data,
          tenant_id: tenantId,
        },
      });
    });

    // 5. Audit log (fire and forget, outside transaction)
    this.auditService.log({
      tenantId,
      userId,
      action: 'CREATE',
      resourceType: 'Payment',
      resourceId: payment.id,
      changes: { amount: data.amount, invoiceId: data.invoice_id, method: data.payment_method },
    });

    return payment;
  }

  async findAll(
    userId: string,
    studentId?: string,
    status?: string,
    method?: string,
  ) {
    const user = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });

    if (!user?.tenant_id) {
      return [];
    }

    const where: Prisma.paymentsWhereInput = {
      tenant_id: user.tenant_id,
    };
    if (studentId) where.student_id = studentId;
    if (status) {
      if (status.includes(',')) {
        where.status = { in: status.split(',') };
      } else {
        where.status = status;
      }
    }
    if (method) {
      if (method.includes(',')) {
        where.payment_method = { in: method.split(',') };
      } else {
        where.payment_method = method;
      }
    }

    return this.prisma.payments.findMany({
      where,
      take: 100,
      orderBy: { created_at: 'desc' },
      include: {
        students: {
          select: {
            id: true,
            first_name: true,
            last_name: true,
            admission_number: true,
          },
        },
        invoices: true,
      },
    });
  }

  async findOne(userId: string, id: string) {
    const user = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });

    if (!user?.tenant_id) {
      return null;
    }

    return this.prisma.payments.findUnique({
      where: { id, tenant_id: user.tenant_id },
      include: {
        students: {
          select: {
            id: true,
            first_name: true,
            last_name: true,
            admission_number: true,
          },
        },
        invoices: true,
      },
    });
  }

  // Update not typical for payments (ledger style), but included for completeness if needed for corrections
  async update(
    userId: string,
    id: string,
    data: Prisma.paymentsUncheckedUpdateInput,
  ) {
    const user = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });

    if (!user?.tenant_id) {
      throw new ForbiddenException('User does not have a tenant assigned');
    }

    return this.prisma.payments.update({
      where: { id, tenant_id: user.tenant_id },
      data,
    });
  }

  async findRecent(userId: string, limit: number) {
    const user = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    if (!user?.tenant_id) return [];

    return this.prisma.payments.findMany({
      where: { tenant_id: user.tenant_id },
      take: limit,
      orderBy: { created_at: 'desc' },
      include: {
        students: {
          select: { first_name: true, last_name: true, admission_number: true },
        },
      },
    });
  }

  async findUnmatched(userId: string) {
    const user = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    if (!user?.tenant_id) return [];

    return this.prisma.payments.findMany({
      where: {
        tenant_id: user.tenant_id,
        status: { not: 'completed' }, // Assuming 'completed' means reconciled/verified
        // OR invoices: { none: {} } ?
        // The reconciliation logic links payment to invoice. If not linked, it's unmatched?
        // But the schema implies payment has `invoices` relation if linked?
        // Let's assume unmatched means status != 'completed' or 'reconciled'.
      },
      take: 100,
      include: {
        students: {
          select: { first_name: true, last_name: true, admission_number: true },
        },
      },
      orderBy: { payment_date: 'desc' },
    });
  }

  async getPaymentsByMethod(
    userId: string,
    startDate?: string,
    endDate?: string,
  ) {
    const user = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    if (!user?.tenant_id) return [];

    const dateFilter: Prisma.DateTimeFilter = {};
    if (startDate) dateFilter.gte = new Date(startDate);
    if (endDate) dateFilter.lte = new Date(endDate);

    const payments = await this.prisma.payments.groupBy({
      by: ['payment_method'],
      where: {
        tenant_id: user.tenant_id,
        created_at: startDate || endDate ? dateFilter : undefined,
      },
      _sum: { amount: true },
    });

    return payments.map((p) => ({
      method: p.payment_method,
      amount: Number(p._sum.amount || 0),
    }));
  }

  async reconcile(userId: string, paymentId: string, receiptNumber: string) {
    const user = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });

    if (!user?.tenant_id) {
      throw new ForbiddenException('User does not have a tenant assigned');
    }

    const tenantId = user.tenant_id;

    // Wrap read-check-update in a transaction to prevent race conditions
    return this.prisma.$transaction(async (tx) => {
      // 1. Get the payment and related invoice
      const payment = await tx.payments.findFirst({
        where: { id: paymentId, tenant_id: tenantId },
        include: { invoices: true },
      });

      if (!payment) {
        throw new NotFoundException('Payment not found');
      }

      // Idempotency guard: prevent double reconciliation
      if (payment.status === 'completed') {
        return { success: true, message: 'Payment already reconciled' };
      }

      if (!payment.invoices) {
        throw new BadRequestException('Payment is not linked to an invoice');
      }

      // 2. Update the payment
      await tx.payments.update({
        where: { id: paymentId },
        data: {
          payment_reference: receiptNumber,
          status: 'completed',
          payment_date: new Date(),
        },
      });

      // 3. Update the invoice balance (only add if not already counted)
      const invoice = payment.invoices;
      const newPaidAmount =
        Math.round(((Number(invoice.amount_paid) || 0) + (Number(payment.amount) || 0)) * 100) / 100;
      const newStatus =
        newPaidAmount >= Math.round((Number(invoice.total_amount) || 0) * 100) / 100 ? 'paid' : 'partial';

      await tx.invoices.update({
        where: { id: invoice.id },
        data: {
          amount_paid: newPaidAmount,
          status: newStatus,
        },
      });

      this.auditService.log({
        tenantId: tenantId,
        userId,
        action: 'UPDATE',
        resourceType: 'Payment',
        resourceId: paymentId,
        changes: { action: 'reconcile', receiptNumber, newInvoiceStatus: newStatus },
      });

      return { success: true };
    });
  }

  async verifyReceiptUniqueness(
    receiptNumber: string,
    tenantId: string,
  ): Promise<boolean> {
    const existing = await this.prisma.payments.findFirst({
      where: {
        receipt_number: receiptNumber,
        tenant_id: tenantId,
      },
      select: { id: true },
    });
    return !existing;
  }

  async createPaymentPlan(
    tenantId: string,
    data: {
      studentId: string;
      totalAmount: number;
      installmentsCount: number;
      frequency: string;
      startDate: string;
      currency: string;
    },
  ) {
    // Calculate end date based on frequency and count
    const startDate = new Date(data.startDate);
    const endDate = new Date(startDate);
    if (data.frequency === 'monthly') {
      endDate.setMonth(endDate.getMonth() + data.installmentsCount);
    } else if (data.frequency === 'weekly') {
      endDate.setDate(endDate.getDate() + data.installmentsCount * 7);
    } else if (data.frequency === 'termly') {
      endDate.setMonth(endDate.getMonth() + data.installmentsCount * 4);
    }

    // Wrap plan + installment creation in a transaction for atomicity
    return this.prisma.$transaction(async (tx) => {
      const plan = await tx.payment_plans.create({
        data: {
          tenant_id: tenantId,
          student_id: data.studentId,
          total_amount: data.totalAmount,
          installments_count: data.installmentsCount,
          frequency: data.frequency,
          start_date: startDate,
          end_date: endDate,
          currency: data.currency,
          status: 'active',
        },
      });

      // Safe integer arithmetic: convert to cents first to avoid floating-point errors
      const totalCents = Math.round(data.totalAmount * 100);
      const baseCents = Math.floor(totalCents / data.installmentsCount);
      const lastCents = totalCents - baseCents * (data.installmentsCount - 1);
      const baseAmount = baseCents / 100;
      const lastAmount = lastCents / 100;

      for (let i = 0; i < data.installmentsCount; i++) {
        const dueDate = new Date(startDate);
        if (data.frequency === 'monthly') {
          dueDate.setMonth(dueDate.getMonth() + i);
        } else if (data.frequency === 'weekly') {
          dueDate.setDate(dueDate.getDate() + i * 7);
        } else if (data.frequency === 'termly') {
          dueDate.setMonth(dueDate.getMonth() + i * 4);
        }

        const isLast = i === data.installmentsCount - 1;
        await tx.payment_installments.create({
          data: {
            payment_plan_id: plan.id,
            installment_number: i + 1,
            amount: isLast ? lastAmount : baseAmount,
            due_date: dueDate,
            status: 'pending',
          },
        });
      }

      return plan;
    });
  }
}
