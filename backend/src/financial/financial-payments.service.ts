import { Injectable, BadRequestException } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { resolvePaymentStudentId } from './financial-payment-student.helper';
import { getReceiptScoped } from './financial-child-scope.helper';
import {
  invoiceStatusForPaid,
  OUTSTANDING_INVOICE_STATUSES,
} from '../finance/invoice-status';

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
    // Read the DTO's declared field (transaction_reference). The old
    // `data.payment_reference` never matched the whitelisted DTO, so the dedup
    // was dead and a null reference was always persisted.
    const ref = data.transaction_reference as string | undefined;
    // NOT-NULL @db.Date column; default to now() so an omitted value can't
    // become new Date(undefined) = Invalid Date -> Prisma 500.
    const paymentDate = data.payment_date
      ? new Date(data.payment_date as string)
      : new Date();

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

      // Tenant-scoped read for the overpayment guard and status recompute. The
      // student_id is DERIVED from the invoice (never trusted from the client),
      // so an admin can't credit another student via a forged FK.
      const invoice = invoiceId
        ? await tx.invoices.findFirst({
            // deleted_at guard (BDB-18): never post against a soft-deleted one.
            where: { id: invoiceId, tenant_id: tenantId, deleted_at: null },
            select: { amount_paid: true, total_amount: true, student_id: true },
          })
        : null;
      const studentId = await resolvePaymentStudentId(
        this.prisma,
        tenantId,
        invoice,
        data,
      );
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
          student_id: studentId,
          amount,
          payment_method: data.payment_method as string,
          payment_date: paymentDate,
          receipt_number: `RCP-${randomUUID().split('-')[0].toUpperCase()}`,
          status: 'completed',
          payment_reference: ref,
          notes: data.notes as string | undefined,
          invoice_id: invoiceId,
          processed_by: userId,
        },
      });

      if (invoiceId && invoice) {
        // Atomic, tenant-scoped increment so concurrent payments to the same
        // invoice cannot lose an update (the previous read-modify-write could).
        await tx.invoices.updateMany({
          where: { id: invoiceId, tenant_id: tenantId },
          data: { amount_paid: { increment: amount } },
        });
        // Derive status from the POST-increment amount_paid, not the stale
        // start-of-tx read. With two concurrent payments the increment lands
        // correctly but a status computed from the pre-concurrent snapshot
        // would desync (e.g. stamp 'partial' on an invoice that is now fully
        // paid). Re-read the fresh row and compare-and-set the status.
        const fresh = await tx.invoices.findFirst({
          where: { id: invoiceId, tenant_id: tenantId },
          select: { amount_paid: true, total_amount: true },
        });
        if (fresh) {
          const freshPaid =
            Math.round((Number(fresh.amount_paid) || 0) * 100) / 100;
          const freshTotal =
            Math.round((Number(fresh.total_amount) || 0) * 100) / 100;
          await tx.invoices.updateMany({
            where: { id: invoiceId, tenant_id: tenantId },
            data: { status: invoiceStatusForPaid(freshPaid, freshTotal) },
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

  // R55-01: parent-reachable receipt read — restrict a parent/student caller to
  // their OWN children (anti cross-family IDOR). See getReceiptScoped.
  async getReceipt(tenantId: string, id: string, parentScopeUserId?: string) {
    return getReceiptScoped(this.prisma, tenantId, id, parentScopeUserId);
  }

  // ============================================================================
  // STATS
  // ============================================================================

  async getFeeStats(tenantId: string) {
    const totalInvoiced = await this.prisma.invoices.aggregate({
      // Canonical spelling is 'cancelled' (double-l); the legacy single-l
      // 'canceled' can never match a persisted row, so the exclusion silently
      // no-op'd and cancelled invoices inflated the total.
      where: { tenant_id: tenantId, status: { not: 'cancelled' } },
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
    // Pending = outstanding-but-not-yet-overdue: the canonical 'pending' and
    // 'partial' states (overdue is reported separately below). The previous
    // legacy spellings ('issued','partially_paid') were backfilled away by the
    // normalize migration and forbidden by invoices_status_check, so they could
    // never match — pendingCount was structurally always 0. Sum across both
    // statuses (a single .find() would also miss one of the two groups).
    const pendingStatuses: string[] = OUTSTANDING_INVOICE_STATUSES.filter(
      (s) => s !== 'overdue',
    );
    const pendingCount = invoiceCounts
      .filter((c) => pendingStatuses.includes(c.status || ''))
      .reduce((acc, c) => acc + c._count.id, 0);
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
