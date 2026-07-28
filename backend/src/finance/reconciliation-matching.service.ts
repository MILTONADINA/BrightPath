import { Injectable, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { OUTSTANDING_INVOICE_STATUSES } from './invoice-status';
// prettier-ignore
import { applyPaymentAcrossInvoices, invoiceRemainingBalance } from './reconciliation-multi-apply';
import { sameCurrencyWhere } from './reconciliation-currency';
import { applyPaymentToInvoiceRun } from './reconciliation-apply.helper';
import { Prisma } from '@prisma/client';
import { DEFAULT_CURRENCY } from './currency-default';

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
        // A stable id tie-breaker is required for cursor pagination when several
        // invoices share a due day; otherwise one can be skipped between pages.
        orderBy: [{ due_date: 'asc' }, { id: 'asc' }],
        take: 500,
        ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
      });
      candidates.push(...page);
      if (page.length < 500) break;
      cursor = page[page.length - 1].id;
    }
    // Multi-invoice matching sums this full set. Returning only the first page
    // turns payment #501 into a false overpayment and leaves invoice #501 unpaid.
    return candidates;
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
      // Allocate against remaining balance, not total, to avoid over-credit (R13-02).
      const balance = invoiceRemainingBalance(invoice);
      if (balance <= 0) continue;
      const amount = Math.min(tempRemaining, balance);
      toMatch.push({ invoiceId: invoice.id, amount });
      tempRemaining -= amount;
    }

    if (Math.abs(tempRemaining) >= 0.01) return null;

    // Credit each matched invoice (R4-09); report only those actually credited.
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
    ) => Promise<unknown>,
  ): Promise<ReconciliationResult | null> {
    const paymentAmount = Number(payment.amount);
    // Match on remaining balance, not total, so apply can't exceed it (R13-02).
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
  ): Promise<boolean> {
    if (!tenantId) throw new ForbiddenException('Tenant context required');

    const run = (tx: Prisma.TransactionClient) =>
      applyPaymentToInvoiceRun(tx, { paymentId, invoiceId, amount, tenantId });

    // Join the engine's tx when present for atomic multi-invoice reconciliation.
    // Returns whether the payment was actually applied (false = already claimed).
    if (externalTx) {
      return run(externalTx);
    }
    return this.prisma.$transaction(run);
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
