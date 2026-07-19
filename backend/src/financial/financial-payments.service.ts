import { Injectable, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { createPaymentWithReceiptRetry } from './financial-receipt-number.helper';
import { resolvePaymentStudentId } from './financial-payment-student.helper';
import { getReceiptScoped } from './financial-child-scope.helper';
import { findDuplicatePayment } from './financial-payment-dedup.helper';
import {
  OUTSTANDING_INVOICE_STATUSES,
  TERMINAL_CREDIT_STATUSES,
} from '../finance/invoice-status';
import { setInvoiceStatusFromCurrentPaid } from '../finance/credit-invoice';
import { STUDENT_IDENTITY_SELECT } from '../institution/services/student-identity-select';
import { resolveTenantLocalDate } from '../common/tenant-timezone.util';

@Injectable()
export class FinancialPaymentsService {
  constructor(private readonly prisma: PrismaService) {}

  // ---- PAYMENTS ----
  async recordPayment(
    tenantId: string,
    userId: string,
    data: Record<string, unknown>,
  ) {
    const amount = Math.round(Number(data.amount) * 100) / 100;
    const invoiceId = data.invoice_id as string | undefined;
    // DTO field is transaction_reference (old payment_reference never matched whitelist).
    const ref = data.transaction_reference as string | undefined;
    // NOT-NULL @db.Date: default to tenant-LOCAL date (UTC new Date() is off-by-one).
    const paymentDate: Date | string = data.payment_date
      ? new Date(data.payment_date as string)
      : await resolveTenantLocalDate(this.prisma, tenantId);

    return this.prisma.$transaction(async (tx) => {
      // Tenant-scoped read; student_id is DERIVED from the invoice (never client-trusted).
      const invoice = invoiceId
        ? await tx.invoices.findFirst({
            // deleted_at guard (BDB-18): never post against a soft-deleted one.
            where: { id: invoiceId, tenant_id: tenantId, deleted_at: null },
            select: {
              amount_paid: true,
              total_amount: true,
              student_id: true,
              status: true,
            },
          })
        : null;
      // Anti-IDOR: reject a foreign/unresolved invoice_id before it is persisted.
      if (invoiceId && !invoice)
        throw new BadRequestException('Invoice not found');
      // Never post against a written-off invoice — would resurrect its status.
      if (
        invoice?.status &&
        TERMINAL_CREDIT_STATUSES.includes(String(invoice.status).toLowerCase())
      ) {
        throw new BadRequestException(
          `Invoice is ${invoice.status} and cannot accept a payment`,
        );
      }
      const studentId = await resolvePaymentStudentId(
        this.prisma,
        tenantId,
        invoice,
        data,
      );

      // R72-14: UNCONDITIONAL idempotency — ref rejects a replay; else a short-window natural-key match is a double-submit → return existing.
      const dup = await findDuplicatePayment(tx.payments, tenantId, {
        transactionReference: ref,
        invoiceId,
        studentId,
        amount,
        paymentMethod: data.payment_method as string,
        paymentDate,
      });
      if (dup) {
        const existing = await tx.payments.findFirst({
          where: { id: dup.id, tenant_id: tenantId },
        });
        if (existing) return existing;
      }

      // Bounded P2002-retry: a rare per-tenant receipt_number collision
      // regenerates instead of 500-ing the payment.
      const payment = await createPaymentWithReceiptRetry(tx.payments, 'RCP', {
        tenant_id: tenantId,
        student_id: studentId,
        amount,
        payment_method: data.payment_method as string,
        payment_date: paymentDate,
        status: 'completed',
        payment_reference: ref,
        notes: data.notes as string | undefined,
        invoice_id: invoiceId,
        processed_by: userId,
      });

      if (invoiceId && invoice) {
        // Overpayment enforced on the WRITE via `amount_paid: { lte: total-amount }` (positive total) so a stale pre-check can't race the cap; 0 rows => overpay. Terminal filter in WHERE = race-safe vs concurrent cancel.
        const total =
          Math.round((Number(invoice.total_amount) || 0) * 100) / 100;
        const where =
          total > 0
            ? {
                id: invoiceId,
                tenant_id: tenantId,
                status: { notIn: TERMINAL_CREDIT_STATUSES },
                amount_paid: { lte: Math.round((total - amount) * 100) / 100 },
              }
            : {
                id: invoiceId,
                tenant_id: tenantId,
                status: { notIn: TERMINAL_CREDIT_STATUSES },
              };
        const incremented = await tx.invoices.updateMany({
          where,
          data: { amount_paid: { increment: amount } },
        });
        if (total > 0 && incremented.count === 0) {
          throw new BadRequestException(
            `Payment amount (${amount}) exceeds outstanding balance`,
          );
        }
        // Recompute status only when credited (a 0-row race-cancel must not resurrect).
        if (incremented.count > 0)
          await setInvoiceStatusFromCurrentPaid(tx, tenantId, invoiceId);
      }
      return payment;
    });
  }

  async findAllPayments(tenantId: string, query: Record<string, unknown>) {
    // prettier-ignore
    const where: Record<string, unknown> = { tenant_id: tenantId, deleted_at: null };
    if (query.studentId) where.student_id = query.studentId;
    return this.prisma.payments.findMany({
      where: where as { tenant_id: string; student_id?: string },
      take: 100,
      orderBy: { payment_date: 'desc' },
      // PII clamp: project only identity fields the UI renders (no profiles/full row).
      include: {
        students: { select: STUDENT_IDENTITY_SELECT },
        invoices: true,
      },
    });
  }

  // R55-01: restrict a parent/student caller to their OWN children (anti cross-family IDOR).
  async getReceipt(tenantId: string, id: string, parentScopeUserId?: string) {
    return getReceiptScoped(this.prisma, tenantId, id, parentScopeUserId);
  }

  // ---- STATS ----
  async getFeeStats(tenantId: string) {
    // Real obligations only (outstanding + paid); draft/refunded/cancelled excluded so a refunded (total_amount kept, amount_paid=0) or draft can't inflate totals. // prettier-ignore
    const realStatuses: string[] = [...OUTSTANDING_INVOICE_STATUSES, 'paid'];
    const totalInvoiced = await this.prisma.invoices.aggregate({
      where: { tenant_id: tenantId, status: { in: realStatuses }, deleted_at: null }, // prettier-ignore
      _sum: { total_amount: true },
    });
    // Collected = Σ invoice.amount_paid (ledger); a refund leaves the payment 'completed' (R18). // prettier-ignore
    const totalCollected = await this.prisma.invoices.aggregate({
      where: { tenant_id: tenantId, status: { in: realStatuses }, deleted_at: null }, // prettier-ignore
      _sum: { amount_paid: true },
    });
    const invoiceCounts = await this.prisma.invoices.groupBy({
      by: ['status'],
      where: { tenant_id: tenantId, deleted_at: null },
      _count: { id: true },
    });
    const totalInvoices = invoiceCounts.reduce(
      (acc, curr) => acc + curr._count.id,
      0,
    );
    const paidCount =
      invoiceCounts.find((c) => c.status === 'paid')?._count.id || 0;
    // Pending = outstanding-but-not-overdue; sum BOTH groups (a .find() misses one).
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
      (Number(totalCollected._sum.amount_paid) || 0);
    return {
      totalInvoiced: Number(totalInvoiced._sum.total_amount) || 0,
      totalCollected: Number(totalCollected._sum.amount_paid) || 0,
      totalPending: totalPending > 0 ? totalPending : 0,
      totalInvoices,
      paidCount,
      pendingCount,
      overdueCount,
    };
  }
}
