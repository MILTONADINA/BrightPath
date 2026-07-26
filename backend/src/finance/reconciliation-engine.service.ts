import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  ReconciliationMatchingService,
  ReconciliationResult,
} from './reconciliation-matching.service';
import { ReconciliationCreditService } from './reconciliation-credit.service';
import { invoiceRemainingBalance } from './reconciliation-multi-apply';
import { DEFAULT_CURRENCY } from './currency-default';

/**
 * Payment-to-invoice matching and overpayment orchestration engine.
 *
 * Extracted from {@link ReconciliationService} (Q-10) so the parent stays a
 * thin facade. Runs the full reconcilePayment strategy ladder inside a single
 * Prisma transaction: exact match → multi-invoice match → partial match →
 * overpayment (with auto credit note) → flag for manual review.
 */
@Injectable()
export class ReconciliationEngineService {
  private readonly logger = new Logger(ReconciliationEngineService.name);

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
      const paymentCurrency = payment.currency || DEFAULT_CURRENCY;

      // Step 1: Exact amount match — compare the payment to the invoice's
      // REMAINING BALANCE (total - amount_paid), never the raw total. A
      // 'partial' candidate is already partly paid, so an exact match on total
      // would apply more than the open balance and make validateReconcileAmount
      // throw, permanently blocking auto-reconciliation (R13-02, mirrors Step 2).
      const exactMatch = candidates.find(
        (inv) =>
          Math.abs(invoiceRemainingBalance(inv) - paymentAmount) < 0.01 &&
          (inv.currency || DEFAULT_CURRENCY) === paymentCurrency,
      );

      if (exactMatch) {
        await this.matching.applyPaymentToInvoice(
          payment.id,
          exactMatch.id,
          paymentAmount,
          tenantId,
          tx,
        );
        return {
          payment_id: payment.id,
          matched_invoices: [exactMatch.id],
          status: 'matched' as const,
          confidence: 100,
          notes: 'Exact amount match',
        };
      }

      // Step 2: Multiple invoice match — pass the engine's tx so the whole
      // multi-invoice apply joins this single transaction (atomic) and credits
      // EVERY matched invoice, not just the first (R4-09).
      const multiMatch = await this.matching.tryMultipleInvoiceMatch(
        tx,
        payment,
        candidates,
        tenantId,
      );
      if (multiMatch) return multiMatch;

      // Bind the engine's tx so the single-invoice partial apply also joins
      // this transaction (atomic reconciliation).
      const applyFn = (pid: string, iid: string, amt: number, tid: string) =>
        this.matching.applyPaymentToInvoice(pid, iid, amt, tid, tx);

      // Step 3: Partial payment match
      const partialMatch = await this.matching.tryPartialMatch(
        payment,
        candidates,
        tenantId,
        applyFn,
      );
      if (partialMatch) return partialMatch;

      // Step 4: Overpayment — settle the candidate with the smallest REMAINING
      // BALANCE and issue a credit note for the surplus. Using the raw total
      // over-applies an already-partially-paid invoice (validateReconcileAmount
      // throws) and would over-state the credit-note remainder (R13-02).
      const smallestInvoice = candidates.reduce((min, inv) =>
        invoiceRemainingBalance(inv) < invoiceRemainingBalance(min) ? inv : min,
      );
      const balance = invoiceRemainingBalance(smallestInvoice);

      if (paymentAmount > balance) {
        const appliedAmount = Math.min(paymentAmount, balance);
        const applied = await this.matching.applyPaymentToInvoice(
          payment.id,
          smallestInvoice.id,
          appliedAmount,
          tenantId,
          tx,
        );
        // Idempotency: if the payment was ALREADY reconciled (invoice_id set, so
        // the claim applied nothing), do NOT mint a fresh credit note. Without
        // this, a payment left non-completed by a prior overpayment run was
        // re-processed every auto-match and fabricated a new spendable credit
        // note each time (unbounded phantom credit). Report already-handled.
        if (!applied) {
          return {
            payment_id: payment.id,
            matched_invoices: [],
            status: 'flagged' as const,
            confidence: 0,
            notes: 'Payment already reconciled — no action taken',
          };
        }
        const remainingAmount = paymentAmount - appliedAmount;

        let creditNoteId: string | null = null;
        if (payment.student_id && payment.tenant_id) {
          const creditNote = await this.credit.createCreditNote(
            {
              tenantId: payment.tenant_id,
              studentId: payment.student_id,
              amount: remainingAmount,
              currency: paymentCurrency,
              reason: `Overpayment on payment ${payment.id} against invoice ${smallestInvoice.id}`,
            },
            tx,
          );
          creditNoteId = creditNote.id;
          this.logger.log(
            `Credit note ${creditNote.id} created for overpayment: ${paymentCurrency} ${remainingAmount.toFixed(2)} ` +
              `for student ${payment.student_id} (payment ${payment.id}).`,
          );
        }

        // Mark the payment terminal so it leaves autoMatchAll's non-completed
        // working set — otherwise this overpayment is re-reconciled on every run.
        await tx.payments.update({
          where: { id: payment.id },
          data: { status: 'completed' },
        });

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
}
