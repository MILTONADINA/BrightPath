import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { OUTSTANDING_INVOICE_STATUSES } from './invoice-status';
// prettier-ignore
import { applyPaymentAcrossInvoices, invoiceRemainingBalance } from './reconciliation-multi-apply';
import {
  canonicalReconciliationCurrency,
  sameCurrencyWhere,
} from './reconciliation-currency';
import { applyPaymentToInvoiceRun } from './reconciliation-apply.helper';
import { Prisma } from '@prisma/client';
import { requireExplicitCurrency } from './currency-default';
import { fetchReconciliationHistory } from './reconciliation-history-query.helper';
import { assertMaterializationWithinLimit } from '../common/materialization-limit.helper';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { invoiceOrganizationWhere } from './finance-organization-scope.helper';
import { assertReconciliationInvoiceCandidateIntegrity as assertCandidateRelations } from './reconciliation-relation-integrity.helper';
import {
  InvoiceCandidate,
  ReconciliationResult,
} from './reconciliation-matching.types';
import { planFullPaymentAllocation } from './reconciliation-match-allocation.helper';
import { financeForbidden } from './finance-refusal';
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
    actorScope?: ActorOrganizationScope,
  ): Promise<InvoiceCandidate[]> {
    const studentId = payment.student_id;
    if (!studentId) return [];
    await assertCandidateRelations(
      tx,
      { ...payment, student_id: studentId },
      actorScope,
    );
    const where = {
      student_id: studentId,
      status: { in: OUTSTANDING_INVOICE_STATUSES },
      tenant_id: payment.tenant_id,
      deleted_at: null,
      ...sameCurrencyWhere(payment.currency),
      ...invoiceOrganizationWhere(actorScope, payment.tenant_id),
    };
    const candidates: InvoiceCandidate[] = [];
    let cursor: string | undefined;
    for (;;) {
      const page = await tx.invoices.findMany({
        where,
        orderBy: [{ due_date: 'asc' }, { id: 'asc' }],
        take: 500,
        ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
      });
      assertMaterializationWithinLimit(
        candidates.length,
        page.length,
        'reconciliation invoice candidates',
      );
      candidates.push(...page);
      if (page.length < 500) break;
      cursor = page[page.length - 1].id;
    }
    return candidates;
  }
  async tryMultipleInvoiceMatch(
    tx: Prisma.TransactionClient,
    payment: { id: string; amount: Prisma.Decimal; currency: string | null },
    candidates: InvoiceCandidate[],
    tenantId: string,
  ): Promise<ReconciliationResult | null> {
    const toMatch = planFullPaymentAllocation(payment, candidates);
    if (!toMatch) return null;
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
      amount: Prisma.Decimal.Value,
      tenantId: string,
    ) => Promise<boolean>,
  ): Promise<ReconciliationResult | null> {
    const paymentAmount = new Prisma.Decimal(payment.amount);
    const matchingInvoice = candidates.find(
      (inv) =>
        canonicalReconciliationCurrency(inv.currency) ===
          canonicalReconciliationCurrency(payment.currency) &&
        invoiceRemainingBalance(inv).greaterThanOrEqualTo(paymentAmount),
    );
    if (matchingInvoice) {
      const applied = await applyFn(
        payment.id,
        matchingInvoice.id,
        paymentAmount.toFixed(2),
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
        notes: `Partial payment of ${requireExplicitCurrency(payment.currency, 'payment')} ${paymentAmount.toFixed(2)} applied to invoice`,
      };
    }
    return null;
  }
  async applyPaymentToInvoice(
    paymentId: string,
    invoiceId: string,
    amount: Prisma.Decimal.Value,
    tenantId: string,
    externalTx?: Prisma.TransactionClient,
    expectedPayment?: {
      amount: Prisma.Decimal.Value;
      currency: string | null;
    },
    actorScope?: ActorOrganizationScope,
    completeStagedGraph?: () => Promise<void>,
  ): Promise<boolean> {
    if (!tenantId) throw financeForbidden('Tenant context required');

    const run = (tx: Prisma.TransactionClient) =>
      applyPaymentToInvoiceRun(tx, {
        paymentId,
        invoiceId,
        amount,
        tenantId,
        actorScope,
        completeStagedGraph,
        ...(expectedPayment
          ? {
              expectedPaymentAmount: expectedPayment.amount,
              expectedPaymentCurrency: expectedPayment.currency,
            }
          : {}),
      });

    if (externalTx) {
      return run(externalTx);
    }
    return this.prisma.$transaction(run);
  }

  async getHistory(
    tenantId: string,
    limit: number,
    actorScope?: ActorOrganizationScope,
  ) {
    return fetchReconciliationHistory(this.prisma, tenantId, limit, actorScope);
  }
}
