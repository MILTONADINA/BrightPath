import {
  NotFoundException,
  BadRequestException,
  ConflictException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { TERMINAL_CREDIT_STATUSES } from './invoice-status';
import { setLockedInvoiceStatusFromCurrentPaid } from './credit-invoice';
import { validateReconcileAmount } from './reconciliation-amount';
import { canonicalReconciliationCurrency } from './reconciliation-currency';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import {
  invoiceOrganizationWhere,
  paymentOrganizationWhere,
} from './finance-organization-scope.helper';
import {
  claimInvoiceCreditArbiter,
  releaseInvoiceCreditArbiter,
} from './pending-payment-idempotency.helper';
import {
  lockAndAssertInvoiceRelations,
  lockAndAssertPaymentRelations,
} from './finance-exact-relation-guard.helper';

/**
 * Apply a single payment to a single invoice inside an existing transaction.
 * Extracted verbatim from ReconciliationMatchingService.applyPaymentToInvoice
 * so the service stays under the god-file line limit; logic is unchanged.
 */
export async function applyPaymentToInvoiceRun(
  tx: Prisma.TransactionClient,
  args: {
    paymentId: string;
    invoiceId: string;
    amount: Prisma.Decimal.Value;
    tenantId: string;
    expectedPaymentAmount?: Prisma.Decimal.Value;
    expectedPaymentCurrency?: string | null;
    actorScope?: ActorOrganizationScope;
    /**
     * Complete a deliberately staged composite representation before the
     * mandatory whole-graph proof. The callback cannot bypass the proof: any
     * malformed payment/invoice/credit-asset state still rolls back here.
     */
    completeStagedGraph?: () => Promise<void>;
  },
): Promise<boolean> {
  const { paymentId, invoiceId, amount, tenantId } = args;

  await lockAndAssertPaymentRelations(tx, {
    tenantId,
    paymentId,
    context: 'Reconciliation payment',
    actorScope: args.actorScope,
  });
  await lockAndAssertInvoiceRelations(tx, {
    tenantId,
    invoiceId,
    context: 'Reconciliation invoice',
    actorScope: args.actorScope,
  });

  const payment = await tx.payments.findFirst({
    where: {
      id: paymentId,
      tenant_id: tenantId,
      status: 'completed',
      deleted_at: null,
      ...paymentOrganizationWhere(args.actorScope, tenantId),
    },
  });
  if (!payment) throw new NotFoundException(`Payment ${paymentId} not found`);

  const hasExpectedAmount = args.expectedPaymentAmount !== undefined;
  const expectedAmount = hasExpectedAmount
    ? args.expectedPaymentAmount!
    : payment.amount;
  const hasExpectedCurrency = args.expectedPaymentCurrency !== undefined;
  const expectedCurrency = hasExpectedCurrency
    ? args.expectedPaymentCurrency
    : payment.currency;

  const invoiceRecord = await tx.invoices.findFirst({
    where: {
      id: invoiceId,
      tenant_id: tenantId,
      ...invoiceOrganizationWhere(args.actorScope, tenantId),
    },
  });
  if (!invoiceRecord)
    throw new NotFoundException(`Invoice ${invoiceId} not found`);

  // Same-student invariant (parity with the create + recredit paths): a manual
  // reconcile must not settle student B's invoice with student A's payment —
  // that pollutes the ledger and falsely links A's cash to B. The auto-match
  // engine is immune because it derives candidates from payment.student_id; the
  // manual path takes a client-supplied invoiceId, so it must check here.
  if (payment.student_id && payment.student_id !== invoiceRecord.student_id) {
    throw new BadRequestException(
      'Payment student does not match the invoice student',
    );
  }

  // Same-currency invariant (parity with the auto-match engine's
  // sameCurrencyWhere + exact-match currency check): crediting a KES payment
  // onto a USD invoice mis-values it (a 1000-USD invoice marked paid for ~7 USD
  // of KES). FR-009: a null currency on either side is refused (422), never
  // folded into a default.
  if (
    canonicalReconciliationCurrency(payment.currency) !==
    canonicalReconciliationCurrency(invoiceRecord.currency)
  ) {
    throw new BadRequestException(
      'Payment currency does not match the invoice currency',
    );
  }

  // Reject reconciling a terminal/written-off invoice (fast-fail pre-read).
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

  // Clamp caller amount to the paid amount and invoice open balance.
  const amt = validateReconcileAmount(amount, payment, invoiceRecord);
  const creditSource = `reconciliation:${paymentId}`;
  const arbiter = await claimInvoiceCreditArbiter(
    tx,
    tenantId,
    invoiceId,
    creditSource,
  );

  // Idempotency: claim the payment only if not yet applied → no double-credit.
  // Returns false when the payment was already reconciled (invoice_id set) so
  // the caller can skip a duplicated side-effect (e.g. minting a 2nd credit note).
  const claimed = await tx.payments.updateMany({
    where: {
      id: paymentId,
      tenant_id: tenantId,
      status: 'completed',
      invoice_id: null,
      deleted_at: null,
      ...(expectedAmount !== undefined ? { amount: expectedAmount } : {}),
      ...(expectedCurrency !== undefined ? { currency: expectedCurrency } : {}),
      ...paymentOrganizationWhere(args.actorScope, tenantId),
    },
    data: { invoice_id: invoiceId },
  });
  if (claimed.count === 0) {
    await releaseInvoiceCreditArbiter(tx, arbiter, creditSource);
    return false;
  }

  // Atomic increment with terminal filter in WHERE (TOCTOU guard, R10-09).
  // A 0-row landing after the payment claim is a hard failure: throwing makes
  // the surrounding transaction roll the claim back instead of linking a
  // payment to an invoice that received no money.
  const credited = await tx.invoices.updateMany({
    where: {
      id: invoiceId,
      tenant_id: tenantId,
      status: { notIn: TERMINAL_CREDIT_STATUSES },
      ...invoiceOrganizationWhere(args.actorScope, tenantId),
    },
    data: { amount_paid: { increment: amt } },
  });
  if (credited.count === 0) {
    throw new ConflictException(
      `Invoice ${invoiceId} was cancelled or removed while the payment was being reconciled; the payment was not applied`,
    );
  }
  // R77: validateReconcileAmount ran on a STALE pre-read and the terminal-status
  // WHERE does not cap the increment against the balance, so two concurrent
  // reconciles onto one invoice both pass and push amount_paid past total.
  // Enforce the over-credit backstop on the post-increment read (rolls the tx
  // back on paid>total), mirroring the credit-note + creditInvoice paths.
  await setLockedInvoiceStatusFromCurrentPaid(tx, tenantId, invoiceId, {
    enforceNoOverCredit: true,
  });
  await args.completeStagedGraph?.();
  await lockAndAssertPaymentRelations(tx, {
    tenantId,
    paymentId,
    context: 'Reconciliation final payment graph',
    actorScope: args.actorScope,
  });
  await lockAndAssertInvoiceRelations(tx, {
    tenantId,
    invoiceId,
    context: 'Reconciliation final invoice graph',
    actorScope: args.actorScope,
  });
  await releaseInvoiceCreditArbiter(tx, arbiter, creditSource);
  return true;
}

/**
 * Mark a payment terminal only when it is still the tenant-scoped row claimed
 * for this invoice. A missing row is a transaction-level conflict: the invoice
 * credit and any overpayment credit note must roll back with it.
 */
export async function completeClaimedPayment(
  tx: Prisma.TransactionClient,
  paymentId: string,
  tenantId: string,
  invoiceId: string,
): Promise<void> {
  await lockAndAssertPaymentRelations(tx, {
    tenantId,
    paymentId,
    context: 'Reconciliation completion payment',
  });
  const completed = await tx.payments.updateMany({
    where: {
      id: paymentId,
      tenant_id: tenantId,
      invoice_id: invoiceId,
    },
    data: { status: 'completed' },
  });
  if (completed.count !== 1) {
    throw new ConflictException(
      `Payment ${paymentId} changed while reconciliation was completing; no ledger changes were applied`,
    );
  }
  await lockAndAssertPaymentRelations(tx, {
    tenantId,
    paymentId,
    context: 'Reconciliation completion final payment graph',
  });
  await lockAndAssertInvoiceRelations(tx, {
    tenantId,
    invoiceId,
    context: 'Reconciliation completion final invoice graph',
  });
}
