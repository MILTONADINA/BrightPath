import { Injectable, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { OUTSTANDING_INVOICE_STATUSES } from './invoice-status';
// prettier-ignore
import { applyPaymentAcrossInvoices, invoiceRemainingBalance } from './reconciliation-multi-apply';
import { sameCurrencyWhere } from './reconciliation-currency';
import { applyPaymentToInvoiceRun } from './reconciliation-apply.helper';
import { Prisma } from '@prisma/client';
import { DEFAULT_CURRENCY } from './currency-default';
import { fetchReconciliationHistory } from './reconciliation-history-query.helper';
import { assertMaterializationWithinLimit } from '../common/materialization-limit.helper';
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
    const where = {
      student_id: payment.student_id,
      status: { in: OUTSTANDING_INVOICE_STATUSES },
      tenant_id: payment.tenant_id,
      deleted_at: null,
      ...sameCurrencyWhere(payment.currency),
    };
    const candidates: InvoiceCandidate[] = [];
    let cursor: string | undefined;
    for (;;) {
      const page = await tx.invoices.findMany({
        where,
        // Stable tie-breaker: invoices sharing a due day must not be skipped.
        orderBy: [{ due_date: 'asc' }, { id: 'asc' }],
        take: 500,
        ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
      });
      // INV-TRUTH-006 / INV-VERIFY-013: multi-invoice matching retains every
      // candidate, so bounded query pages still require a fixed total ceiling.
      assertMaterializationWithinLimit(
        candidates.length,
        page.length,
        'reconciliation invoice candidates',
      );
      candidates.push(...page);
      if (page.length < 500) break;
      cursor = page[page.length - 1].id;
    }
    // Matching sums the full set; a first-page cap creates false overpayments.
    return candidates;
  }
  async tryMultipleInvoiceMatch(
    tx: Prisma.TransactionClient,
    payment: { id: string; amount: Prisma.Decimal; currency: string | null },
    candidates: InvoiceCandidate[],
    tenantId: string,
  ): Promise<ReconciliationResult | null> {
    let remainingCents = Math.round(Number(payment.amount) * 100);
    const toMatch: { invoiceId: string; amount: number }[] = [];

    for (const invoice of candidates) {
      if (remainingCents <= 0) break;
      if (
        (invoice.currency || DEFAULT_CURRENCY) !==
        (payment.currency || DEFAULT_CURRENCY)
      ) {
        continue;
      }
      // Allocate against remaining balance, not total, to avoid over-credit (R13-02).
      const balanceCents = Math.round(invoiceRemainingBalance(invoice) * 100);
      if (balanceCents <= 0) continue;
      const amountCents = Math.min(remainingCents, balanceCents);
      toMatch.push({ invoiceId: invoice.id, amount: amountCents / 100 });
      remainingCents -= amountCents;
    }

    if (remainingCents !== 0) return null;

    // Credit each matched invoice (R4-09); report only those actually credited.
    const matchedInvoices = await applyPaymentAcrossInvoices(
      tx,
      payment.id,
      tenantId,
      payment.amount,
      toMatch,
      payment.currency,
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
    ) => Promise<boolean>,
  ): Promise<ReconciliationResult | null> {
    const paymentAmount = Number(payment.amount);
    const paymentCents = Math.round(paymentAmount * 100);
    const matchingInvoice = candidates.find(
      (inv) =>
        (inv.currency || DEFAULT_CURRENCY) ===
          (payment.currency || DEFAULT_CURRENCY) &&
        Math.round(invoiceRemainingBalance(inv) * 100) >= paymentCents,
    );
    if (matchingInvoice) {
      const applied = await applyFn(
        payment.id,
        matchingInvoice.id,
        paymentAmount,
        tenantId,
      );
      if (!applied) {
        return {
          payment_id: payment.id,
          matched_invoices: [],
          status: 'flagged',
          confidence: 0,
          notes: 'Payment already reconciled — no action taken',
        };
      }
      return {
        payment_id: payment.id,
        matched_invoices: [matchingInvoice.id],
        status: 'partial',
        confidence: 85,
        notes: `Partial payment of ${payment.currency || DEFAULT_CURRENCY} ${paymentAmount.toFixed(2)} applied to invoice`,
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
    expectedPayment?: {
      amount: Prisma.Decimal | number;
      currency: string | null;
    },
  ): Promise<boolean> {
    if (!tenantId) throw new ForbiddenException('Tenant context required');

    const run = (tx: Prisma.TransactionClient) =>
      applyPaymentToInvoiceRun(tx, {
        paymentId,
        invoiceId,
        amount,
        tenantId,
        ...(expectedPayment
          ? {
              expectedPaymentAmount: expectedPayment.amount,
              expectedPaymentCurrency: expectedPayment.currency,
            }
          : {}),
      });

    // Join the engine's tx when present for atomic multi-invoice reconciliation.
    // Returns whether the payment was actually applied (false = already claimed).
    if (externalTx) {
      return run(externalTx);
    }
    return this.prisma.$transaction(run);
  }

  async getHistory(tenantId: string, limit: number) {
    return fetchReconciliationHistory(this.prisma, tenantId, limit);
  }
}
