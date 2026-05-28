import { Injectable } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class FinancialPaymentsService {
  constructor(private readonly prisma: PrismaService) {}

  // ============================================================================
  // PAYMENTS
  // ============================================================================

  async recordPayment(
    tenantId: string,
    userId: string,
    data: Record<string, unknown>,
  ) {
    return this.prisma.$transaction(async (tx) => {
      const payment = await tx.payments.create({
        data: {
          tenant_id: tenantId,
          student_id: data.student_id as string,
          amount: data.amount as number,
          payment_method: data.payment_method as string,
          payment_date: new Date(data.payment_date as string),
          receipt_number: `RCP-${randomUUID().split('-')[0].toUpperCase()}`,
          status: 'completed',
          payment_reference: data.payment_reference as string | undefined,
          notes: data.notes as string | undefined,
          invoice_id: data.invoice_id as string | undefined,
          processed_by: userId,
        },
      });
      if (data.invoice_id) {
        const invoice = await tx.invoices.findFirst({
          where: { id: data.invoice_id as string, tenant_id: tenantId },
        });
        if (invoice) {
          const newPaidAmount =
            (Number(invoice.amount_paid) || 0) + (data.amount as number);
          const newStatus =
            newPaidAmount >= (Number(invoice.total_amount) || 0)
              ? 'paid'
              : 'partial';
          await tx.invoices.update({
            where: { id: invoice.id },
            data: { amount_paid: newPaidAmount, status: newStatus },
          });
        }
      }
      return payment;
    });
  }

  async findAllPayments(tenantId: string, query: Record<string, unknown>) {
    const where: Record<string, unknown> = { tenant_id: tenantId };
    if (query.studentId) where.student_id = query.studentId;
    return this.prisma.payments.findMany({
      where: where as { tenant_id: string; student_id?: string },
      take: 100,
      orderBy: { payment_date: 'desc' },
      include: { students: { include: { profiles: true } }, invoices: true },
    });
  }

  async getReceipt(tenantId: string, id: string) {
    return this.prisma.payments.findFirst({
      where: { id, tenant_id: tenantId },
      include: { students: { include: { profiles: true } }, invoices: true },
    });
  }

  // ============================================================================
  // STATS
  // ============================================================================

  async getFeeStats(tenantId: string) {
    const totalInvoiced = await this.prisma.invoices.aggregate({
      where: { tenant_id: tenantId, status: { not: 'canceled' } },
      _sum: { total_amount: true },
    });
    const totalCollected = await this.prisma.payments.aggregate({
      where: { tenant_id: tenantId, status: 'completed' },
      _sum: { amount: true },
    });
    const invoiceCounts = await this.prisma.invoices.groupBy({
      by: ['status'],
      where: { tenant_id: tenantId },
      _count: { id: true },
    });
    const totalInvoices = invoiceCounts.reduce(
      (acc, curr) => acc + curr._count.id,
      0,
    );
    const paidCount =
      invoiceCounts.find((c) => c.status === 'paid')?._count.id || 0;
    const pendingCount =
      invoiceCounts.find((c) =>
        ['issued', 'partially_paid'].includes(c.status || ''),
      )?._count.id || 0;
    const overdueCount =
      invoiceCounts.find((c) => c.status === 'overdue')?._count.id || 0;
    const totalPending =
      (Number(totalInvoiced._sum.total_amount) || 0) -
      (Number(totalCollected._sum.amount) || 0);
    return {
      totalInvoiced: Number(totalInvoiced._sum.total_amount) || 0,
      totalCollected: Number(totalCollected._sum.amount) || 0,
      totalPending: totalPending > 0 ? totalPending : 0,
      totalInvoices,
      paidCount,
      pendingCount,
      overdueCount,
    };
  }
}
