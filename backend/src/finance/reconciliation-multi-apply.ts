import { Prisma } from '@prisma/client';
import { ConflictException } from '@nestjs/common';
import { creditLockedRequired } from './required-invoice-credit.helper';
import {
  claimInvoiceCreditArbiter,
  releaseInvoiceCreditArbiter,
  type InvoiceCreditArbiter,
} from './pending-payment-idempotency.helper';
import {
  lockAndAssertInvoiceRelations,
  lockAndAssertPaymentRelations,
  type LockedInvoiceRelations,
} from './finance-exact-relation-guard.helper';

type Tx = Prisma.TransactionClient;

export interface InvoiceApplication {
  invoiceId: string;
  amount: string;
}

/**
 * Remaining balance owed on a candidate invoice (total_amount - amount_paid),
 * clamped to >= 0. The allocator and the apply-path cap both use this so an
 * already-partially-paid ('partial') invoice can never be credited beyond what
 * it still owes (R13-02). Accepts the columns the candidate query returns.
 */
export function invoiceRemainingBalance(invoice: {
  total_amount: Prisma.Decimal | number | null;
  amount_paid: Prisma.Decimal | number | null;
}): Prisma.Decimal {
  return Prisma.Decimal.max(
    new Prisma.Decimal(invoice.total_amount ?? 0).minus(
      invoice.amount_paid ?? 0,
    ),
    0,
  ).toDecimalPlaces(2);
}

/**
 * Apply ONE payment across MULTIPLE invoices atomically inside the engine's tx.
 *
 * The single-invoice path ({@link ReconciliationMatchingService.applyPaymentToInvoice})
 * uses the scalar `payments.invoice_id` column as its "already applied" claim:
 * it sets `invoice_id` only `where invoice_id: null`, so a SECOND apply for the
 * same payment finds the column non-null, matches 0 rows, and silently skips the
 * credit. Looping that path over N invoices therefore credits only the first
 * invoice while every invoice is still reported as matched (R4-09).
 *
 * This helper claims the payment ONCE for the whole batch (idempotency against a
 * concurrent reconciliation of the same payment), then credits EACH invoice via
 * the canonical {@link creditInvoice} (atomic increment + recomputed status). It
 * returns the ids of the invoices it actually credited — the caller reports only
 * those as matched. A 0-row claim (payment already reconciled) credits nothing
 * and returns []. Joins the caller's transaction so the multi-invoice apply is
 * all-or-nothing.
 *
 * Before each credit the invoice's CURRENT remaining balance is re-read inside
 * the tx. Every intended application must still fit and land. A missing,
 * terminal, or concurrently credited invoice throws so the surrounding
 * transaction rolls back the payment claim and every earlier credit; silently
 * clamping or skipping would commit only part of the claimed payment.
 */
export async function applyPaymentAcrossInvoices(
  tx: Tx,
  paymentId: string,
  tenantId: string,
  paymentAmount: Prisma.Decimal | number,
  applications: InvoiceApplication[],
  paymentCurrency: string | null = null,
): Promise<string[]> {
  if (applications.length === 0) return [];

  const expected = new Prisma.Decimal(paymentAmount).toDecimalPlaces(2);
  const seenInvoices = new Set<string>();
  const normalized = applications.map(({ invoiceId, amount }) => {
    const exact = new Prisma.Decimal(amount).toDecimalPlaces(2);
    if (
      !exact.isFinite() ||
      exact.lessThanOrEqualTo(0) ||
      seenInvoices.has(invoiceId)
    ) {
      throw new ConflictException(
        'Payment split contains an invalid or duplicate invoice application',
      );
    }
    seenInvoices.add(invoiceId);
    return { invoiceId, amount: exact.toFixed(2) };
  });
  const allocated = normalized.reduce(
    (sum, item) => sum.plus(item.amount),
    new Prisma.Decimal(0),
  );
  if (
    !expected.isFinite() ||
    expected.lessThanOrEqualTo(0) ||
    !allocated.equals(expected)
  ) {
    throw new ConflictException(
      'Payment split must allocate the full payment amount exactly once',
    );
  }

  // This helper is an exported money boundary, not merely an engine detail.
  // Prove the claimed payment and every target invoice before the first CAS so
  // a direct caller cannot settle a same-tenant but incoherent relation.
  await lockAndAssertPaymentRelations(tx, {
    tenantId,
    paymentId,
    context: 'Multi-invoice reconciliation payment',
  });
  const invoiceLocks = new Map<string, LockedInvoiceRelations>();
  for (const invoiceId of [...seenInvoices].sort()) {
    invoiceLocks.set(
      invoiceId,
      await lockAndAssertInvoiceRelations(tx, {
        tenantId,
        invoiceId,
        context: 'Multi-invoice reconciliation invoice',
      }),
    );
  }

  const creditSource = `reconciliation:${paymentId}`;
  const arbiters: InvoiceCreditArbiter[] = [];
  for (const invoiceId of [...seenInvoices].sort()) {
    arbiters.push(
      await claimInvoiceCreditArbiter(tx, tenantId, invoiceId, creditSource),
    );
  }

  // Claim the payment once for the entire batch. Mark it with the first
  // invoice id (the scalar column can only hold one) so a concurrent
  // reconciliation of the same payment cannot re-apply it.
  const claimed = await tx.payments.updateMany({
    where: {
      id: paymentId,
      tenant_id: tenantId,
      invoice_id: null,
      status: 'completed',
      deleted_at: null,
      amount: paymentAmount,
      currency: paymentCurrency,
    },
    data: { invoice_id: normalized[0].invoiceId },
  });
  if (claimed.count === 0) {
    for (const arbiter of arbiters) {
      await releaseInvoiceCreditArbiter(tx, arbiter, creditSource);
    }
    return [];
  }

  const credited: string[] = [];
  // Record the ACTUAL per-invoice split so a later reversal (payment-recredit)
  // can undo EXACTLY what was credited to each invoice. The scalar
  // payments.invoice_id only holds applications[0]; without this allocation
  // record a reversal would over-reverse the first invoice (negative) and orphan
  // the credits on invoices 2..N. Stored in the existing payments.metadata jsonb.
  const allocations: Array<{ invoice_id: string; amount: string }> = [];
  for (const { invoiceId, amount: requested } of normalized) {
    const current = await tx.invoices.findFirst({
      where: { id: invoiceId, tenant_id: tenantId },
      select: { total_amount: true, amount_paid: true },
    });
    if (
      !current ||
      new Prisma.Decimal(requested).lessThanOrEqualTo(0) ||
      new Prisma.Decimal(requested).greaterThan(
        invoiceRemainingBalance(current),
      )
    ) {
      throw new ConflictException(
        `Invoice ${invoiceId} changed while the payment split was being reconciled; no part of the payment was applied`,
      );
    }

    const locked = invoiceLocks.get(invoiceId);
    if (!locked) {
      throw new ConflictException('Invoice relation lock was not retained');
    }
    await creditLockedRequired(tx, locked, requested);
    credited.push(invoiceId);
    allocations.push({ invoice_id: invoiceId, amount: requested });
  }

  // The payment was already claimed + tenant-verified by the updateMany above,
  // so a follow-up update({ where: { id } }) is safe. Merge into (not replace)
  // any existing metadata (e.g. provider receipt info).
  const existing = await tx.payments.findFirst({
    where: { id: paymentId, tenant_id: tenantId },
    select: { metadata: true },
  });
  const baseMeta =
    existing?.metadata && typeof existing.metadata === 'object'
      ? (existing.metadata as Record<string, unknown>)
      : {};
  const recorded = await tx.payments.updateMany({
    where: {
      id: paymentId,
      tenant_id: tenantId,
      invoice_id: normalized[0].invoiceId,
      status: 'completed',
      deleted_at: null,
      amount: paymentAmount,
      currency: paymentCurrency,
    },
    data: { metadata: { ...baseMeta, invoice_allocations: allocations } },
  });
  if (recorded.count !== 1) {
    throw new ConflictException(
      `Payment ${paymentId} changed while its invoice split was being recorded; no part of the payment was applied`,
    );
  }

  // Only the complete split representation is authoritative. The payment link,
  // every invoice scalar, and allocation metadata were deliberately staged
  // between the initial proof and this point, so prove the final graph now—not
  // at an inconsistent midpoint—and let any failure roll the transaction back.
  await lockAndAssertPaymentRelations(tx, {
    tenantId,
    paymentId,
    context: 'Multi-invoice reconciliation final payment',
  });
  for (const invoiceId of [...seenInvoices].sort()) {
    await lockAndAssertInvoiceRelations(tx, {
      tenantId,
      invoiceId,
      context: 'Multi-invoice reconciliation final invoice',
    });
  }
  for (const arbiter of arbiters) {
    await releaseInvoiceCreditArbiter(tx, arbiter, creditSource);
  }
  return credited;
}
