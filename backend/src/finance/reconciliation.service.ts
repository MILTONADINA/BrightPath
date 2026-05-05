import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  ReconciliationMatchingService,
  ReconciliationResult,
} from './reconciliation-matching.service';
import { ReconciliationCreditService } from './reconciliation-credit.service';

@Injectable()
export class ReconciliationService {
  private readonly logger = new Logger(ReconciliationService.name);

  constructor(
    private prisma: PrismaService,
    private matching: ReconciliationMatchingService,
    private credit: ReconciliationCreditService,
  ) {}

  async reconcilePayment(
    paymentId: string,
    tenantId: string,
  ): Promise<ReconciliationResult> {
    return this.prisma.$transaction(async (tx) => {
      const payment = await tx.payments.findFirst({
        where: { id: paymentId, tenant_id: tenantId },
      });

      if (!payment) {
        throw new Error(`Payment ${paymentId} not found`);
      }

      const candidates = await this.matching.findCandidateInvoicesTx(
        tx,
        payment,
      );

      if (candidates.length === 0) {
        return {
          payment_id: payment.id,
          matched_invoices: [],
          status: 'no_match' as const,
          confidence: 0,
          notes: 'No matching invoices found for this student',
        };
      }

      const paymentAmount = Number(payment.amount);
      const paymentCurrency = payment.currency || 'USD';

      // Step 1: Exact amount match
      const exactMatch = candidates.find(
        (inv) =>
          Math.abs(Number(inv.total_amount) - paymentAmount) < 0.01 &&
          (inv.currency || 'USD') === paymentCurrency,
      );

      if (exactMatch) {
        await this.matching.applyPaymentToInvoice(
          payment.id,
          exactMatch.id,
          paymentAmount,
          tenantId,
        );
        return {
          payment_id: payment.id,
          matched_invoices: [exactMatch.id],
          status: 'matched' as const,
          confidence: 100,
          notes: 'Exact amount match',
        };
      }

      // Step 2: Multiple invoice match
      const applyFn = this.matching.applyPaymentToInvoice.bind(this.matching);
      const multiMatch = await this.matching.tryMultipleInvoiceMatch(
        payment,
        candidates,
        tenantId,
        applyFn,
      );
      if (multiMatch) return multiMatch;

      // Step 3: Partial payment match
      const partialMatch = await this.matching.tryPartialMatch(
        payment,
        candidates,
        tenantId,
        applyFn,
      );
      if (partialMatch) return partialMatch;

      // Step 4: Overpayment
      const smallestInvoice = candidates.reduce((min, inv) =>
        Number(inv.total_amount) < Number(min.total_amount) ? inv : min,
      );

      if (paymentAmount > Number(smallestInvoice.total_amount)) {
        const appliedAmount = Number(smallestInvoice.total_amount);
        await this.matching.applyPaymentToInvoice(
          payment.id,
          smallestInvoice.id,
          appliedAmount,
          tenantId,
        );
        const remainingAmount = paymentAmount - appliedAmount;

        let creditNoteId: string | null = null;
        if (payment.student_id && payment.tenant_id) {
          const creditNote = await this.credit.createCreditNote({
            tenantId: payment.tenant_id,
            studentId: payment.student_id,
            amount: remainingAmount,
            currency: paymentCurrency,
            reason: `Overpayment on payment ${payment.id} against invoice ${smallestInvoice.id}`,
          });
          creditNoteId = creditNote.id;
          this.logger.log(
            `Credit note ${creditNote.id} created for overpayment: ${paymentCurrency} ${remainingAmount.toFixed(2)} ` +
              `for student ${payment.student_id} (payment ${payment.id}).`,
          );
        }

        return {
          payment_id: payment.id,
          matched_invoices: [smallestInvoice.id],
          status: 'overpayment' as const,
          confidence: 80,
          notes:
            `Overpayment of ${paymentCurrency} ${remainingAmount.toFixed(2)}. ` +
            (creditNoteId
              ? `Credit note ${creditNoteId} created automatically.`
              : `No student linked — manual credit note required.`),
        };
      }

      // Step 5: Flag for manual review
      return {
        payment_id: payment.id,
        matched_invoices: [],
        status: 'flagged' as const,
        confidence: 0,
        notes: 'Requires manual review - ambiguous match',
      };
    });
  }

  async applyPaymentToInvoice(
    paymentId: string,
    invoiceId: string,
    amount: number,
    tenantId: string,
  ): Promise<void> {
    return this.matching.applyPaymentToInvoice(
      paymentId,
      invoiceId,
      amount,
      tenantId,
    );
  }

  async createCreditNote(
    data: Parameters<ReconciliationCreditService['createCreditNote']>[0],
  ) {
    return this.credit.createCreditNote(data);
  }

  async getCreditNotes(studentId: string, tenantId: string) {
    return this.credit.getCreditNotes(studentId, tenantId);
  }

  async applyCreditNote(
    creditNoteId: string,
    invoiceId: string,
    amount: number,
    tenantId: string,
  ) {
    return this.credit.applyCreditNote(
      creditNoteId,
      invoiceId,
      amount,
      tenantId,
    );
  }

  async getHistory(tenantId: string, limit: number) {
    return this.matching.getHistory(tenantId, limit);
  }

  async autoMatchAll(tenantId: string) {
    if (!tenantId) return { matched: 0, unmatched: 0, errors: [] };

    const payments = await this.prisma.payments.findMany({
      where: { tenant_id: tenantId, status: { not: 'completed' } },
      select: { id: true },
      take: 500,
    });

    let matchedCount = 0;
    const errors: string[] = [];

    for (const p of payments) {
      try {
        const result = await this.reconcilePayment(p.id, tenantId);
        if (['matched', 'partial', 'overpayment'].includes(result.status)) {
          matchedCount++;
        }
      } catch (e: unknown) {
        const message = e instanceof Error ? e.message : 'Unknown error';
        errors.push(`Payment ${p.id}: ${message}`);
      }
    }

    return {
      matched: matchedCount,
      unmatched: payments.length - matchedCount,
      errors,
    };
  }
}
