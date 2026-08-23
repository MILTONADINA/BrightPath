import { BadRequestException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  invoiceStatusForPaid,
  TERMINAL_CREDIT_STATUSES,
} from './invoice-status';
import { deriveInvoiceBalance } from '../financial/invoice-balance.helper';

type Tx = Prisma.TransactionClient;

/** Typed invariant failure so cleanup can quarantine captured cash safely. */
export class InvoiceOverCreditException extends BadRequestException {}

/**
 * Recompute and persist an invoice's status from its CURRENT (post-increment)
 * paid total, tenant-scoped, inside the caller's transaction (R10-09 sibling).
 *
 * The status MUST be derived from the value that actually landed in the row,
 * never from a pre-increment read. Under concurrency two credits both read the
 * old `amount_paid`, both compute a status from that stale base, and the last
 * writer persists a status that disagrees with the now-incremented total (e.g.
 * a fully-paid invoice left as 'partial'). Re-reading inside the same tx AFTER
 * the increment sees the serialized post-increment total, so the persisted
 * status is always a function of the real paid amount. No-op (returns null)
 * when the invoice is missing under this tenant.
 */
export async function setInvoiceStatusFromCurrentPaid(
  tx: Tx,
  tenantId: string,
  invoiceId: string,
  // R77: when the caller just applied a POSITIVE credit, enforce the
  // over-credit invariant on the SAME post-increment read (no extra query). The
  // atomic {increment} + terminal-status WHERE does NOT cap paid against total,
  // and callers validate on a STALE pre-read, so two concurrent credits both
  // pass and push amount_paid past total_amount (phantom overpayment → inflated
  // refund headroom). paid==total is fine; any representable cent OVER rolls back.
  opts: { enforceNoOverCredit?: boolean } = {},
): Promise<string | null> {
  const current = await tx.invoices.findFirst({
    where: { id: invoiceId, tenant_id: tenantId },
    select: { amount_paid: true, total_amount: true },
  });
  if (!current) return null;

  const paid = new Prisma.Decimal(current.amount_paid ?? 0);
  const total = new Prisma.Decimal(current.total_amount ?? 0);
  if (
    opts.enforceNoOverCredit &&
    total.greaterThan(0) &&
    paid.greaterThan(total)
  ) {
    throw new InvoiceOverCreditException(
      `Payment would over-credit the invoice (paid ${paid.toFixed(2)} exceeds total ${total.toFixed(2)}); reduce the applied amount to the outstanding balance.`,
    );
  }
  const status = invoiceStatusForPaid(paid.toNumber(), total.toNumber());
  await tx.invoices.updateMany({
    where: { id: invoiceId, tenant_id: tenantId },
    data: {
      status,
      // Every amount_paid writer funnels through this post-write recompute.
      // Persisting the Decimal debt repairs legacy NULLs and prevents a new
      // payment from leaving reminders/UI with a stale balance.
      balance: deriveInvoiceBalance(total, paid),
    },
  });
  return status;
}

/**
 * Credit a payment's amount to its invoice and recompute the invoice status,
 * tenant-scoped, inside the caller's transaction. Uses an atomic {increment}
 * to avoid lost updates when multiple payments post to the same invoice
 * concurrently (read-modify-write could drop one). The status is then derived
 * from the POST-increment paid total via {@link setInvoiceStatusFromCurrentPaid}
 * — never from the pre-increment read — so concurrent credits cannot persist a
 * stale status (R10-09 sibling). No-op when the invoice is not found under this
 * tenant. Returns the recomputed status (or null). Accepts a negative amount for
 * reversals; the post-increment re-read recomputes the status either direction.
 */
export async function creditInvoice(
  tx: Tx,
  tenantId: string,
  invoiceId: string,
  amount: Prisma.Decimal | number | string | null | undefined,
): Promise<string | null> {
  const paymentAmount = new Prisma.Decimal(amount ?? 0).toDecimalPlaces(2);
  // A POSITIVE credit must never resurrect a written-off invoice: if a settlement
  // (webhook/reconciliation) lands AFTER an admin cancelled/voided/refunded the
  // invoice, crediting it would flip status back to paid/partial and silently
  // reverse the write-off (over-collection). Block that by filtering terminal
  // statuses in the atomic updateMany WHERE (race-safe — no read-modify-write).
  let where: Prisma.invoicesWhereInput;
  if (paymentAmount.greaterThan(0)) {
    where = {
      id: invoiceId,
      tenant_id: tenantId,
      status: { notIn: TERMINAL_CREDIT_STATUSES },
    };
  } else {
    // R73: a NEGATIVE amount is a reversal (payment-recredit). Guard the atomic
    // decrement with amount_paid >= |amount| so it can NEVER drive amount_paid
    // below zero. Without this, a double-reversal — a manual refund already
    // zeroed amount_paid, then a payment PATCH re-reverses the SAME credit —
    // stored a negative amount_paid, so the generated balance (total - paid)
    // showed 2x owed (parent over-billed) and Σ amount_paid understated collected
    // revenue. Mirrors reverseInvoiceCreditForRefund's { amount_paid: { gte } }.
    where = {
      id: invoiceId,
      tenant_id: tenantId,
      amount_paid: { gte: paymentAmount.abs() },
    };
  }
  const claimed = await tx.invoices.updateMany({
    where,
    data: { amount_paid: { increment: paymentAmount } },
  });
  if (claimed.count === 0) return null;

  // R77: enforce the over-credit backstop on the SAME post-increment read for a
  // positive credit (negative reversals already have the gte guard above). This
  // makes over-credit structurally impossible for EVERY creditInvoice caller
  // (webhook/reconcile-single/reconcile-multi) with no extra query.
  return setInvoiceStatusFromCurrentPaid(tx, tenantId, invoiceId, {
    enforceNoOverCredit: paymentAmount.greaterThan(0),
  });
}
