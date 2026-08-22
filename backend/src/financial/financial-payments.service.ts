import { Injectable, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { createPaymentWithReceiptRetry } from './financial-receipt-number.helper';
import { resolvePaymentStudentId } from './financial-payment-student.helper';
import { getReceiptScoped } from './financial-child-scope.helper';
import {
  findDuplicatePayment,
  lockKeylessPayment,
} from './financial-payment-dedup.helper';
import { TERMINAL_CREDIT_STATUSES } from '../finance/invoice-status';
import { setInvoiceStatusFromCurrentPaid } from '../finance/credit-invoice';
import { STUDENT_IDENTITY_SELECT } from '../institution/services/student-identity-select';
import {
  currencyForRecordedPayment,
  resolveTenantCurrency,
} from './financial-currency.helper';
import { feeStatsForTenant } from './financial-fee-stats.helper';
import {
  assertPaymentDateNotFuture,
  currentPaymentDateForWrite,
} from '../finance/payment-date-guard';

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
    const tenantCurrency = await resolveTenantCurrency(this.prisma, tenantId);
    const invoiceId = data.invoice_id as string | undefined;
    // DTO field is transaction_reference (old payment_reference never matched whitelist).
    const ref = data.transaction_reference as string | undefined;
    // NOT-NULL @db.Date: default to tenant-LOCAL date (UTC new Date() is off-by-one).
    const paymentDate: Date = data.payment_date
      ? (await assertPaymentDateNotFuture(
          this.prisma,
          tenantId,
          data.payment_date,
        ))!
      : await currentPaymentDateForWrite(this.prisma, tenantId);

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
              currency: true,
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
      const total = invoice
        ? Math.round((Number(invoice.total_amount) || 0) * 100) / 100
        : 0;
      // A positive payment cannot be posted against an uninitialized/zero-value
      // invoice. Treating total<=0 as "uncapped" creates paid>total, a negative
      // balance and inflated collected revenue. Keep zero-total/zero-paid drafts
      // valid; this guard applies only when actual money is being recorded.
      if (invoiceId && invoice && amount > 0 && total <= 0) {
        throw new BadRequestException(
          'Invoice must have a positive total before accepting a payment',
        );
      }
      const studentId = await resolvePaymentStudentId(
        this.prisma,
        tenantId,
        invoice,
        data,
      );

      // R72-14: UNCONDITIONAL idempotency — ref rejects a replay; else a short-window natural-key match is a double-submit → return existing.
      const dedupArgs = {
        transactionReference: ref,
        invoiceId,
        studentId,
        amount,
        paymentMethod: data.payment_method as string,
        paymentDate,
      };
      // No DB uniqueness backs a keyless cash payment. Serialize this natural
      // key so the waiter performs its duplicate read after the winner commits.
      await lockKeylessPayment(tx, tenantId, dedupArgs);
      const dup = await findDuplicatePayment(tx.payments, tenantId, dedupArgs);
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
        payment_method: data.payment_method,
        payment_date: paymentDate,
        status: 'completed',
        // An invoice-linked payment must carry the SAME unit as the debt.
        // Otherwise a USD invoice can be incremented by a default-KES row as
        // though the numeric values were directly comparable.
        currency: currencyForRecordedPayment(invoice, tenantCurrency),
        payment_reference: ref,
        notes: data.notes,
        invoice_id: invoiceId,
        processed_by: userId,
      });

      if (invoiceId && invoice) {
        // Overpayment enforced on the WRITE via `amount_paid: { lte: total-amount }` (positive total) so a stale pre-check can't race the cap; 0 rows => overpay. Terminal filter in WHERE = race-safe vs concurrent cancel.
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
        // Exactly one linked invoice must receive the credit. A zero-row result
        // means a concurrent cancel/delete or balance change won; throwing rolls
        // the completed payment insert back with it instead of committing an
        // orphaned money row. `id` is unique, so any non-one count is invalid.
        if (incremented.count !== 1) {
          throw new BadRequestException(
            `Payment amount (${amount}) exceeds outstanding balance`,
          );
        }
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
    return feeStatsForTenant(this.prisma, tenantId);
  }
}
