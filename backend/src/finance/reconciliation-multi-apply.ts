import { Prisma } from '@prisma/client';
import { ConflictException } from '@nestjs/common';
import { creditInvoice } from './credit-invoice';

type Tx = Prisma.TransactionClient;

export interface InvoiceApplication {
  invoiceId: string;
  amount: number;
}

const round2 = (n: unknown): number => Math.round((Number(n) || 0) * 100) / 100;

/**
 * Remaining balance owed on a candidate invoice (total_amount - amount_paid),
 * clamped to >= 0. The allocator and the apply-path cap both use this so an
 * already-partially-paid ('partial') invoice can never be credited beyond what
 * it still owes (R13-02). Accepts the columns the candidate query returns.
 */
export function invoiceRemainingBalance(invoice: {
  total_amount: Prisma.Decimal | number | null;
  amount_paid: Prisma.Decimal | number | null;
}): number {
  const balance = round2(invoice.total_amount) - round2(invoice.amount_paid);
  return Math.max(0, round2(balance));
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

  const expectedCents = Math.round(Number(paymentAmount) * 100);
  const seenInvoices = new Set<string>();
  const normalized = applications.map(({ invoiceId, amount }) => {
    const cents = Math.round(Number(amount) * 100);
    if (
      !Number.isSafeInteger(cents) ||
      cents <= 0 ||
      seenInvoices.has(invoiceId)
    ) {
      throw new ConflictException(
        'Payment split contains an invalid or duplicate invoice application',
      );
    }
    seenInvoices.add(invoiceId);
    return { invoiceId, amount: cents / 100, cents };
  });
  const allocatedCents = normalized.reduce((sum, item) => sum + item.cents, 0);
  if (
    !Number.isSafeInteger(expectedCents) ||
    expectedCents <= 0 ||
    allocatedCents !== expectedCents
  ) {
    throw new ConflictException(
      'Payment split must allocate the full payment amount exactly once',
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
  if (claimed.count === 0) return [];

  const credited: string[] = [];
  // Record the ACTUAL per-invoice split so a later reversal (payment-recredit)
  // can undo EXACTLY what was credited to each invoice. The scalar
  // payments.invoice_id only holds applications[0]; without this allocation
  // record a reversal would over-reverse the first invoice (negative) and orphan
  // the credits on invoices 2..N. Stored in the existing payments.metadata jsonb.
  const allocations: Array<{ invoice_id: string; amount: number }> = [];
  for (const { invoiceId, amount: requested } of normalized) {
    const current = await tx.invoices.findFirst({
      where: { id: invoiceId, tenant_id: tenantId },
      select: { total_amount: true, amount_paid: true },
    });
    if (
      !current ||
      requested <= 0 ||
      requested > invoiceRemainingBalance(current)
    ) {
      throw new ConflictException(
        `Invoice ${invoiceId} changed while the payment split was being reconciled; no part of the payment was applied`,
      );
    }

    const status = await creditInvoice(tx, tenantId, invoiceId, requested);
    if (status === null) {
      throw new ConflictException(
        `Invoice ${invoiceId} was cancelled or removed while the payment split was being reconciled; no part of the payment was applied`,
      );
    }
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
  return credited;
}
