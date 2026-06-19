import { Injectable, BadRequestException } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { resolvePaymentStudentId } from './financial-payment-student.helper';
import { getReceiptScoped } from './financial-child-scope.helper';
import { findDuplicatePayment } from './financial-payment-dedup.helper';
import { OUTSTANDING_INVOICE_STATUSES } from '../finance/invoice-status';
import { setInvoiceStatusFromCurrentPaid } from '../finance/credit-invoice';
import { STUDENT_IDENTITY_SELECT } from '../institution/services/student-identity-select';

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

      // R72-14: UNCONDITIONAL idempotency. With a transaction_reference, reject a
      // replay; WITHOUT one (cash), a natural-key match within a short window is a
      // double-submit -> return the existing payment and DON'T credit the invoice
      // twice. The old guard ran only inside `if (ref)`, so cash double-credited.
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
      // NOTE: overpayment is no longer pre-checked off the stale start-of-tx
      // read (a TOCTOU window two concurrent payments both passed). It is
      // enforced race-safely on the guarded increment below.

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
        // Overpayment enforced on the WRITE (mirrors the refund decrement's
        // `amount_paid: { gte }` guard): for a known positive total, bound the
        // new paid total with `amount_paid: { lte: total - amount }` so the
        // stale pre-check can't be raced past the cap. 0 rows => a concurrent
        // payment consumed the balance and this overpays. Unknown/0 total keeps
        // the prior unconditional increment.
        const total =
          Math.round((Number(invoice.total_amount) || 0) * 100) / 100;
        const where =
          total > 0
            ? {
                id: invoiceId,
                tenant_id: tenantId,
                amount_paid: { lte: Math.round((total - amount) * 100) / 100 },
              }
            : { id: invoiceId, tenant_id: tenantId };
        const incremented = await tx.invoices.updateMany({
          where,
          data: { amount_paid: { increment: amount } },
        });
        if (total > 0 && incremented.count === 0) {
          throw new BadRequestException(
            `Payment amount (${amount}) exceeds outstanding balance`,
          );
        }
        // Derive status from the POST-increment amount_paid (never the stale
        // start-of-tx read) — shared with the refund/reconcile paths.
        await setInvoiceStatusFromCurrentPaid(tx, tenantId, invoiceId);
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
      // PII clamp: a payments list only labels the payer. `profiles:true`
      // (email/phone) + the full students row (national_id / date_of_birth /
      // guardian_*) over-fetch — project the identity fields the UI renders.
      include: {
        students: { select: STUDENT_IDENTITY_SELECT },
        invoices: true,
      },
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
      // prettier-ignore
      where: { tenant_id: tenantId, status: { not: 'cancelled' }, deleted_at: null },
      _sum: { total_amount: true },
    });
    const totalCollected = await this.prisma.payments.aggregate({
      where: { tenant_id: tenantId, status: 'completed', deleted_at: null },
      _sum: { amount: true },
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
    // Pending = outstanding-but-not-yet-overdue ('pending' + 'partial'; overdue
    // is reported separately). Sum BOTH groups (a single .find() would miss one).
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
