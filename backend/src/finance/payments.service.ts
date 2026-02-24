import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';

@Injectable()
export class PaymentsService {
  constructor(private prisma: PrismaService) {}

  async create(userId: string, data: Prisma.paymentsUncheckedCreateInput) {
    const user = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });

    if (!user?.tenant_id) {
      throw new Error('User does not have a tenant assigned');
    }

    return this.prisma.payments.create({
      data: {
        ...data,
        tenant_id: user.tenant_id,
      },
    });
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
      throw new Error('User does not have a tenant assigned');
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
      throw new Error('User does not have a tenant assigned');
    }

    // 1. Get the payment and related invoice
    const payment = await this.prisma.payments.findFirst({
      where: { id: paymentId, tenant_id: user.tenant_id },
      include: { invoices: true },
    });

    if (!payment) {
      throw new Error('Payment not found');
    }

    if (!payment.invoices) {
      throw new Error('Payment is not linked to an invoice');
    }

    // 2. Update the payment
    await this.prisma.payments.update({
      where: { id: paymentId },
      data: {
        payment_reference: receiptNumber,
        status: 'completed',
        payment_date: new Date(),
      },
    });

    // 3. Update the invoice status logic
    const invoice = payment.invoices;
    const newPaidAmount =
      (Number(invoice.amount_paid) || 0) + (Number(payment.amount) || 0);
    const newStatus =
      newPaidAmount >= (Number(invoice.total_amount) || 0) ? 'paid' : 'partial';

    await this.prisma.invoices.update({
      where: { id: invoice.id },
      data: {
        amount_paid: newPaidAmount,
        status: newStatus,
      },
    });

    return { success: true };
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

    const plan = await this.prisma.payment_plans.create({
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

    // Generate installments
    const installmentAmount =
      Math.round((data.totalAmount / data.installmentsCount) * 100) / 100;

    for (let i = 0; i < data.installmentsCount; i++) {
      const dueDate = new Date(startDate);
      if (data.frequency === 'monthly') {
        dueDate.setMonth(dueDate.getMonth() + i);
      } else if (data.frequency === 'weekly') {
        dueDate.setDate(dueDate.getDate() + i * 7);
      } else if (data.frequency === 'termly') {
        dueDate.setMonth(dueDate.getMonth() + i * 4);
      }

      await this.prisma.payment_installments.create({
        data: {
          payment_plan_id: plan.id,
          installment_number: i + 1,
          amount: installmentAmount,
          due_date: dueDate,
          status: 'pending',
        },
      });
    }

    return plan;
  }
}
