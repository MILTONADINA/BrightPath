import { Injectable, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';

@Injectable()
export class PaymentsQueryService {
  constructor(private prisma: PrismaService) {}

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
    if (!user?.tenant_id) return [];

    const where: Prisma.paymentsWhereInput = { tenant_id: user.tenant_id };
    if (studentId) where.student_id = studentId;
    if (status) {
      where.status = status.includes(',') ? { in: status.split(',') } : status;
    }
    if (method) {
      where.payment_method = method.includes(',')
        ? { in: method.split(',') }
        : method;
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

  /** Payments recorded against one invoice. */
  async findByInvoice(userId: string, invoiceId: string) {
    const user = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    if (!user?.tenant_id) return [];
    return this.prisma.payments.findMany({
      where: { tenant_id: user.tenant_id, invoice_id: invoiceId },
      take: 100,
      orderBy: { created_at: 'desc' },
    });
  }

  /** Payments across a set of invoice ids (reconciliation / fee summaries). */
  async findByInvoiceIds(userId: string, invoiceIds: string[]) {
    const ids = [...new Set(invoiceIds.filter(Boolean))];
    if (ids.length === 0) return [];
    const user = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    if (!user?.tenant_id) return [];
    return this.prisma.payments.findMany({
      where: { tenant_id: user.tenant_id, invoice_id: { in: ids } },
      take: 500,
      orderBy: { created_at: 'desc' },
    });
  }

  async findOne(userId: string, id: string) {
    const user = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    if (!user?.tenant_id) return null;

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

  async update(
    userId: string,
    id: string,
    data: Prisma.paymentsUncheckedUpdateInput,
  ) {
    const user = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    if (!user?.tenant_id)
      throw new ForbiddenException('User does not have a tenant assigned');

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
        invoices: { select: { invoice_number: true } },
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
      where: { tenant_id: user.tenant_id, status: { not: 'completed' } },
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

  async verifyReceiptUniqueness(
    receiptNumber: string,
    tenantId: string,
  ): Promise<boolean> {
    const existing = await this.prisma.payments.findFirst({
      where: { receipt_number: receiptNumber, tenant_id: tenantId },
      select: { id: true },
    });
    return !existing;
  }
}
