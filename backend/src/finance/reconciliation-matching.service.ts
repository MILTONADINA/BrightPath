import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  OUTSTANDING_INVOICE_STATUSES,
  TERMINAL_CREDIT_STATUSES,
} from './invoice-status';
// prettier-ignore
import { applyPaymentAcrossInvoices, invoiceRemainingBalance } from './reconciliation-multi-apply';
import { setInvoiceStatusFromCurrentPaid } from './credit-invoice';
import { sameCurrencyWhere } from './reconciliation-currency';
import { validateReconcileAmount } from './reconciliation-amount';
import { Prisma } from '@prisma/client';

export interface ReconciliationResult {
  payment_id: string;
  matched_invoices: string[];
  status: 'matched' | 'partial' | 'overpayment' | 'no_match' | 'flagged';
  confidence: number;
  notes: string;
}

interface InvoiceCandidate {
  id: string;
  total_amount: Prisma.Decimal;
  amount_paid: Prisma.Decimal | null;
  currency: string | null;
}

@Injectable()
export class ReconciliationMatchingService {
  constructor(private prisma: PrismaService) {}

  async findCandidateInvoicesTx(
    tx: Prisma.TransactionClient,
    payment: {
      student_id: string | null;
      status: string;
      tenant_id: string;
      currency?: string | null;
    },
  ): Promise<InvoiceCandidate[]> {
    if (!payment.student_id) return [];
    return tx.invoices.findMany({
      where: {
        student_id: payment.student_id,
        status: { in: OUTSTANDING_INVOICE_STATUSES },
        tenant_id: payment.tenant_id,
        deleted_at: null,
        ...sameCurrencyWhere(payment.currency),
      },
      orderBy: { due_date: 'asc' },
      take: 500,
    });
  }

  async tryMultipleInvoiceMatch(
    tx: Prisma.TransactionClient,
    payment: { id: string; amount: Prisma.Decimal; currency: string | null },
    candidates: InvoiceCandidate[],
    tenantId: string,
  ): Promise<ReconciliationResult | null> {
    let tempRemaining = Number(payment.amount);
    const toMatch: { invoiceId: string; amount: number }[] = [];

    for (const invoice of candidates) {
      if (tempRemaining <= 0) break;
      // Allocate against the REMAINING BALANCE (total - amount_paid), never the
      // full total: a 'partial' candidate is already partly paid, so crediting
      // its total would push amount_paid past total (R13-02 over-credit).
      const balance = invoiceRemainingBalance(invoice);
      if (balance <= 0) continue;
      const amount = Math.min(tempRemaining, balance);
      toMatch.push({ invoiceId: invoice.id, amount });
      tempRemaining -= amount;
    }

    if (Math.abs(tempRemaining) >= 0.01) return null;

    // Credit EACH matched invoice (R4-09 — the prior loop only credited the
    // first). Report only the invoices actually credited (no overstated match).
    const matchedInvoices = await applyPaymentAcrossInvoices(
      tx,
      payment.id,
      tenantId,
      toMatch,
    );
    if (matchedInvoices.length === 0) return null;

    return {
      payment_id: payment.id,
      matched_invoices: matchedInvoices,
      status: 'matched',
      confidence: 95,
      notes: `Payment matched across ${matchedInvoices.length} invoices`,
    };
  }

  async tryPartialMatch(
    payment: { id: string; amount: Prisma.Decimal; currency: string | null },
    candidates: InvoiceCandidate[],
    tenantId: string,
    applyFn: (
      paymentId: string,
      invoiceId: string,
      amount: number,
      tenantId: string,
    ) => Promise<void>,
  ): Promise<ReconciliationResult | null> {
    const paymentAmount = Number(payment.amount);
    // Match on remaining balance (total - amount_paid), not raw total, so the
    // full-payment apply can't exceed the balance and abort the tx (R13-02).
    const matchingInvoice = candidates.find(
      (inv) => invoiceRemainingBalance(inv) - paymentAmount >= -0.01,
    );
    if (matchingInvoice) {
      await applyFn(payment.id, matchingInvoice.id, paymentAmount, tenantId);
      return {
        payment_id: payment.id,
        matched_invoices: [matchingInvoice.id],
        status: 'partial',
        confidence: 85,
        notes: `Partial payment of ${payment.currency || 'USD'} ${paymentAmount.toFixed(2)} applied to invoice`,
      };
    }
    return null;
  }

  async applyPaymentToInvoice(
    paymentId: string,
    invoiceId: string,
    amount: number,
    tenantId: string,
    externalTx?: Prisma.TransactionClient,
  ): Promise<void> {
    if (!tenantId) throw new ForbiddenException('Tenant context required');

    const run = async (tx: Prisma.TransactionClient) => {
      const payment = await tx.payments.findFirst({
        where: { id: paymentId, tenant_id: tenantId },
      });
      if (!payment)
        throw new NotFoundException(`Payment ${paymentId} not found`);

      const invoiceRecord = await tx.invoices.findFirst({
        where: { id: invoiceId, tenant_id: tenantId },
      });
      if (!invoiceRecord)
        throw new NotFoundException(`Invoice ${invoiceId} not found`);

      // Reject reconciling a written-off invoice — fast-fail on the pre-read
      // (auto-match feeds only OUTSTANDING; this hits a manual explicit invoiceId).
      if (
        invoiceRecord.status &&
        TERMINAL_CREDIT_STATUSES.includes(
          String(invoiceRecord.status).toLowerCase(),
        )
      ) {
        throw new BadRequestException(
          `Invoice ${invoiceId} is ${invoiceRecord.status} and cannot be reconciled`,
        );
      }

      // Never trust the caller's amount: it cannot exceed what was actually
      // paid (the tenant-scoped payment row) nor the invoice's open balance.
      const amt = validateReconcileAmount(amount, payment, invoiceRecord);

      // Idempotency: claim the payment only if not yet applied → no double-credit.
      const claimed = await tx.payments.updateMany({
        where: { id: paymentId, tenant_id: tenantId, invoice_id: null },
        data: { invoice_id: invoiceId },
      });
      if (claimed.count === 0) return;

      // Atomic increment + post-increment status recompute (R10-09). The terminal
      // filter is IN the WHERE too: a concurrent cancel can commit between the
      // pre-read and here (READ COMMITTED TOCTOU); 0 rows → skip the recompute
      // (running it on a 0-row increment would itself resurrect the write-off).
      const credited = await tx.invoices.updateMany({
        where: {
          id: invoiceId,
          tenant_id: tenantId,
          status: { notIn: TERMINAL_CREDIT_STATUSES },
        },
        data: { amount_paid: { increment: amt } },
      });
      if (credited.count > 0) {
        await setInvoiceStatusFromCurrentPaid(tx, tenantId, invoiceId);
      }
    };

    // Join the engine's tx when present so the whole multi-invoice
    // reconciliation is atomic (no independent nested transaction).
    if (externalTx) {
      await run(externalTx);
    } else {
      await this.prisma.$transaction(run);
    }
  }

  async getHistory(tenantId: string, limit: number) {
    if (!tenantId) return [];
    return this.prisma.payments.findMany({
      where: {
        tenant_id: tenantId,
        status: 'completed',
        deleted_at: null,
        invoices: { isNot: null },
      },
      take: Math.min(Math.max(Number(limit) || 10, 1), 100),
      orderBy: { updated_at: 'desc' },
      include: {
        invoices: true,
        students: { select: { first_name: true, last_name: true } },
      },
    });
  }
}
