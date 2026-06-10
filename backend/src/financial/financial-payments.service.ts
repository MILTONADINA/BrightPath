import { Injectable, BadRequestException } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { invoiceStatusForPaid } from '../finance/invoice-status';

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
    const amount = Math.round(Number(data.amount) * 100) / 100;
    const invoiceId = data.invoice_id as string | undefined;
    const ref = data.payment_reference as string | undefined;

    return this.prisma.$transaction(async (tx) => {
      // Idempotency / dedup: reject a duplicate external reference so a
      // retried request or webhook replay can't record the payment twice.
      if (ref) {
        const dup = await tx.payments.findFirst({
          where: { payment_reference: ref, tenant_id: tenantId },
          select: { id: true },
        });
        if (dup) {
          throw new BadRequestException(
            `Duplicate payment: reference '${ref}' already exists`,
          );
        }
      }

      // Tenant-scoped read for the overpayment guard and status recompute.
      const invoice = invoiceId
        ? await tx.invoices.findFirst({
            // deleted_at guard (BDB-18): never post a payment against a
            // soft-deleted invoice.
            where: { id: invoiceId, tenant_id: tenantId, deleted_at: null },
            select: { amount_paid: true, total_amount: true },
          })
        : null;
      if (invoice) {
        const paid = Math.round((Number(invoice.amount_paid) || 0) * 100) / 100;
        const total =
          Math.round((Number(invoice.total_amount) || 0) * 100) / 100;
        const outstanding = Math.round((total - paid) * 100) / 100;
        // Only enforce against a known positive total (a null/0 total means the
        // amount is not yet set, so we don't block the payment).
        if (total > 0 && amount > outstanding && outstanding >= 0) {
          throw new BadRequestException(
            `Payment amount (${amount}) exceeds outstanding balance (${outstanding})`,
          );
        }
      }

      const payment = await tx.payments.create({
        data: {
          tenant_id: tenantId,
          student_id: data.student_id as string,
          amount,
          payment_method: data.payment_method as string,
          payment_date: new Date(data.payment_date as string),
          receipt_number: `RCP-${randomUUID().split('-')[0].toUpperCase()}`,
          status: 'completed',
          payment_reference: ref,
          notes: data.notes as string | undefined,
          invoice_id: invoiceId,
          processed_by: userId,
        },
      });

      if (invoiceId && invoice) {
        const newPaid =
          Math.round(((Number(invoice.amount_paid) || 0) + amount) * 100) / 100;
        const total =
          Math.round((Number(invoice.total_amount) || 0) * 100) / 100;
        // Atomic, tenant-scoped increment + status in one statement so
        // concurrent payments to the same invoice cannot lose an update
        // (the previous read-modify-write could).
        await tx.invoices.updateMany({
          where: { id: invoiceId, tenant_id: tenantId },
          data: {
            amount_paid: { increment: amount },
            status: invoiceStatusForPaid(newPaid, total),
          },
        });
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
