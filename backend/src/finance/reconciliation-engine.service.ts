import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { ReconciliationMatchingService } from './reconciliation-matching.service';
import type { ReconciliationResult } from './reconciliation-matching.types';
import { ReconciliationCreditService } from './reconciliation-credit.service';
import { invoiceRemainingBalance } from './reconciliation-multi-apply';
import { completeOverpaymentReconciliation } from './reconciliation-overpayment-record.helper';
import { createOverpaymentCreditNote } from './reconciliation-overpayment-credit.helper';
import { Prisma } from '@prisma/client';
import {
  alreadyReconciledResult,
  manualReviewResult,
  noCandidateResult,
  overpaymentResult,
} from './reconciliation-results.helper';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { paymentOrganizationWhere } from './finance-organization-scope.helper';
import { canonicalReconciliationCurrency } from './reconciliation-currency';
import { lockAndAssertPaymentRelations } from './finance-exact-relation-guard.helper';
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
    actorScope?: ActorOrganizationScope,
  ): Promise<ReconciliationResult> {
    return this.prisma.$transaction(
      async (tx) => {
        await lockAndAssertPaymentRelations(tx, {
          tenantId,
          paymentId,
          context: 'Reconciliation payment',
          actorScope,
        });
        const payment = await tx.payments.findFirst({
          where: {
            id: paymentId,
            tenant_id: tenantId,
            status: 'completed',
            invoice_id: null,
            deleted_at: null,
            ...paymentOrganizationWhere(actorScope, tenantId),
          },
        });
        if (!payment) {
          throw new Error(`Payment ${paymentId} not found`);
        }
        const candidates = await this.matching.findCandidateInvoicesTx(
          tx,
          payment,
          actorScope,
        );
        if (candidates.length === 0) {
          return noCandidateResult(payment.id);
        }
        const paymentAmount = new Prisma.Decimal(
          payment.amount,
        ).toDecimalPlaces(2);
        const paymentCurrency = canonicalReconciliationCurrency(
          payment.currency,
        );
        const exactMatch = candidates.find(
          (inv) =>
            invoiceRemainingBalance(inv).equals(paymentAmount) &&
            canonicalReconciliationCurrency(inv.currency) === paymentCurrency,
        );
        if (exactMatch) {
          const applied = await this.matching.applyPaymentToInvoice(
            payment.id,
            exactMatch.id,
            paymentAmount,
            tenantId,
            tx,
            { amount: payment.amount, currency: payment.currency },
            actorScope,
          );
          if (!applied) {
            return alreadyReconciledResult(payment.id);
          }
          return {
            payment_id: payment.id,
            matched_invoices: [exactMatch.id],
            status: 'matched' as const,
            confidence: 100,
            notes: 'Exact amount match',
          };
        }

        const multiMatch = await this.matching.tryMultipleInvoiceMatch(
          tx,
          payment,
          candidates,
          tenantId,
        );
        if (multiMatch) return multiMatch;

        const applyFn = (
          pid: string,
          iid: string,
          amt: Prisma.Decimal.Value,
          tid: string,
        ) =>
          this.matching.applyPaymentToInvoice(
            pid,
            iid,
            amt,
            tid,
            tx,
            { amount: payment.amount, currency: payment.currency },
            actorScope,
          );

        const partialMatch = await this.matching.tryPartialMatch(
          payment,
          candidates,
          tenantId,
          applyFn,
        );
        if (partialMatch) return partialMatch;

        const smallestInvoice = candidates.reduce((min, inv) =>
          invoiceRemainingBalance(inv).lessThan(invoiceRemainingBalance(min))
            ? inv
            : min,
        );
        const balance = invoiceRemainingBalance(smallestInvoice);

        if (paymentAmount.greaterThan(balance)) {
          const appliedAmount = Prisma.Decimal.min(paymentAmount, balance);
          const remainingAmount = paymentAmount.minus(appliedAmount);
          let creditNoteId: string | null = null;
          const applied = await this.matching.applyPaymentToInvoice(
            payment.id,
            smallestInvoice.id,
            appliedAmount,
            tenantId,
            tx,
            { amount: payment.amount, currency: payment.currency },
            actorScope,
            async () => {
              creditNoteId = await createOverpaymentCreditNote(
                this.credit,
                this.logger,
                tx,
                {
                  tenantId: payment.tenant_id,
                  studentId: payment.student_id,
                  creditAmount: remainingAmount,
                  currency: paymentCurrency,
                  paymentId: payment.id,
                  invoiceId: smallestInvoice.id,
                },
              );

              // Persist both destinations before applyPaymentToInvoiceRun performs
              // its mandatory final payment/invoice graph proof. Proving between
              // the scalar invoice credit and this split representation rejects a
              // legitimate overpayment's intentional intermediate state.
              await completeOverpaymentReconciliation(tx, {
                payment,
                tenantId,
                invoiceId: smallestInvoice.id,
                invoiceAmount: appliedAmount,
                creditNote: { id: creditNoteId, amount: remainingAmount },
              });
            },
          );
          if (!applied) {
            return alreadyReconciledResult(payment.id);
          }

          return overpaymentResult({
            paymentId: payment.id,
            invoiceId: smallestInvoice.id,
            currency: paymentCurrency,
            remainingAmount,
            creditNoteId,
          });
        }

        // Step 5: Flag for manual review
        return manualReviewResult(payment.id);
      },
      {
        isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead,
        timeout: 10_000,
      },
    );
  }
}
