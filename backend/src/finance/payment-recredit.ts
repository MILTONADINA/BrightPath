import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { creditInvoice } from './credit-invoice';
import { assertNoOverCollection } from './payments-invoice-guards';

type Tx = Prisma.TransactionClient;

/**
 * Treat a payment as crediting an invoice only when it is in a "money received"
 * state. Create/reconcile credit on 'completed'; this mirrors that so a PATCH
 * that flips completed→failed (or back) reverses/re-applies the right amount.
 */
function contributesToInvoice(status: string | null | undefined): boolean {
  return status === 'completed' || status === 'paid';
}

/**
 * Apply a payment PATCH while keeping the linked invoice ledger correct (R6-20).
 *
 * A bare `payments.update` lets a correction tool desync the very ledger it is
 * meant to fix: changing amount (5000→1), status (completed→failed), or
 * invoice_id (re-pointing the payment) leaves the original invoice's
 * amount_paid/status frozen at the old contribution. This helper, inside the
 * caller's transaction:
 *   1. reads the payment's current (old) state, tenant-scoped;
 *   2. reverses the old contribution from the old invoice (if it was crediting);
 *   3. writes the patch;
 *   4. re-applies the new contribution to the new invoice (if it now credits).
 *
 * creditInvoice uses an atomic {increment} and recomputes status, so reversal
 * (negative amount) and re-credit both recompute amount_paid + status together.
 * Referenced foreign invoice ids are validated against the caller tenant.
 */
export async function applyPaymentUpdate(
  tx: Tx,
  tenantId: string,
  id: string,
  data: Prisma.paymentsUncheckedUpdateInput,
) {
  const existing = await tx.payments.findFirst({
    where: { id, tenant_id: tenantId },
    select: { amount: true, status: true, invoice_id: true, student_id: true },
  });
  if (!existing) throw new NotFoundException('Payment not found');

  // The id stays the same; resolve the OLD and NEW (invoice, amount, status).
  const oldInvoiceId = existing.invoice_id ?? null;
  const oldAmount = Number(existing.amount) || 0;
  const oldCredits = contributesToInvoice(existing.status);

  const newInvoiceId =
    data.invoice_id === undefined
      ? oldInvoiceId
      : ((data.invoice_id as string | null) ?? null);
  const newAmount =
    data.amount === undefined ? oldAmount : Number(data.amount) || 0;
  const newStatusRaw =
    data.status === undefined
      ? existing.status
      : (data.status as string | null);
  const newCredits = contributesToInvoice(newStatusRaw);

  // R75-02: validate a re-pointed invoice belongs to the caller tenant before
  // writing — UNCONDITIONAL on any invoice_id change. The old `&& newCredits`
  // gate only fired for completed/paid statuses, so a tenant-A FINANCE user
  // could PATCH their own payment with { invoice_id: <tenant-B>, status:
  // 'verified' } (a non-crediting status), skip the check, and then leak
  // tenant-B's invoice via findOne's `include: { invoices: true }`. The DB
  // role bypasses RLS, so any provided cross-tenant FK must be verified here.
  if (newInvoiceId && newInvoiceId !== oldInvoiceId) {
    const target = await tx.invoices.findFirst({
      where: { id: newInvoiceId, tenant_id: tenantId },
      select: { id: true, student_id: true },
    });
    if (!target) throw new NotFoundException('Invoice not found');
    // R118: mirror the create-path invariant (payments-write) — a payment may
    // only be re-pointed to an invoice for the SAME student, else student A's
    // cash would settle student B's balance (ledger pollution).
    if (target.student_id !== existing.student_id) {
      throw new BadRequestException(
        'Payment student_id does not match the invoice student',
      );
    }
  }

  // 1. Reverse the old contribution.
  if (oldCredits && oldInvoiceId) {
    await creditInvoice(tx, tenantId, oldInvoiceId, -oldAmount);
  }

  // R-over-balance: mirror the create-path guard (payments-write:64-71). A bare
  // PATCH could raise a payment's amount (or re-point/flip it to crediting) and
  // over-credit the invoice past its total — the create path rejects that. Read
  // the target invoice's total + its CURRENT amount_paid (already net of the
  // step-1 reversal above) and reject when the new contribution would push paid
  // past total. Rounded to cents to match creditInvoice's accounting.
  if (newCredits && newInvoiceId) {
    const target = await tx.invoices.findFirst({
      where: { id: newInvoiceId, tenant_id: tenantId },
      select: { amount_paid: true, total_amount: true },
    });
    if (target) {
      const cents = (v: unknown) => Math.round((Number(v) || 0) * 100);
      const projected = cents(target.amount_paid) + cents(newAmount);
      const total = cents(target.total_amount);
      if (total >= 0 && projected > total) {
        throw new BadRequestException(
          `Payment would over-credit invoice: projected paid (${projected / 100}) exceeds total (${total / 100}).`,
        );
      }
    }
  }

  // 2. Persist the patch (tenant-scoped).
  const updated = await tx.payments.update({
    where: { id, tenant_id: tenantId },
    data,
  });

  // 3. Re-apply the new contribution.
  if (newCredits && newInvoiceId) {
    await creditInvoice(tx, tenantId, newInvoiceId, newAmount);
    // The pre-check above (96-111) reads amount_paid BEFORE this increment, so
    // two concurrent PATCHes both see the stale total, both pass, and both
    // credit → over-credit past total (TOCTOU). The atomic {increment}
    // serializes on the invoice row lock, so re-reading AFTER our own increment
    // sees the true post-serialization total; reject (rolling the tx back) if a
    // positive credit pushed paid past total. Mirrors the create path.
    await assertNoOverCollection(tx, tenantId, newInvoiceId);
  }

  return updated;
}
