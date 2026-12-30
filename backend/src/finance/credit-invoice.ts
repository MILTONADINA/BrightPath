import { BadRequestException, ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  invoiceStatusForPaid,
  TERMINAL_CREDIT_STATUSES,
} from './invoice-status';
import { deriveInvoiceBalance } from '../financial/invoice-balance.helper';
import { computeObligationHeadroom } from '../finance-collection/ledger/ledger-headroom.helper';
import {
  LockedInvoiceRelations,
  lockAndAssertInvoiceRelations,
} from './finance-exact-relation-guard.helper';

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
export async function setLockedInvoiceStatusFromCurrentPaid(
  tx: Tx,
  tenantId: string,
  invoiceId: string,
  // R77: when the caller just applied a POSITIVE credit, enforce the
  // over-credit invariant on the post-increment shared obligation. The
  // atomic {increment} + terminal-status WHERE does NOT cap paid against total,
  // and callers validate on a STALE pre-read, so two concurrent credits both
  // pass and push amount_paid past total_amount (phantom overpayment → inflated
  // refund headroom). paid==total is fine; any representable cent OVER rolls back.
  opts: {
    enforceNoOverCredit?: boolean;
    scopeWhere?: Prisma.invoicesWhereInput;
    requireMatch?: boolean;
  } = {},
): Promise<string | null> {
  const current = await tx.invoices.findFirst({
    where: {
      id: invoiceId,
      tenant_id: tenantId,
      deleted_at: null,
      ...(opts.scopeWhere ?? {}),
    },
    select: {
      amount_paid: true,
      total_amount: true,
      students: { select: { organization_id: true } },
    },
  });
  if (!current) {
    if (opts.requireMatch) {
      throw new InvoiceOverCreditException(
        `Invoice ${invoiceId} became inaccessible while its credit was finalized`,
      );
    }
    return null;
  }

  const paid = new Prisma.Decimal(current.amount_paid ?? 0);
  const total = new Prisma.Decimal(current.total_amount ?? 0);
  if (opts.enforceNoOverCredit && paid.greaterThan(total)) {
    throw new InvoiceOverCreditException(
      `Payment would over-credit the invoice (paid ${paid.toFixed(2)} exceeds total ${total.toFixed(2)}); reduce the applied amount to the outstanding balance.`,
    );
  }
  if (opts.enforceNoOverCredit) {
    const organizationId = current.students?.organization_id;
    if (!organizationId) {
      throw new InvoiceOverCreditException(
        'Invoice credit school is unavailable',
      );
    }
    const obligation = await computeObligationHeadroom(tx, {
      tenantId,
      organizationId,
      obligationId: invoiceId,
      total,
      amountPaid: paid,
    });
    if (obligation.headroom.isNegative()) {
      throw new InvoiceOverCreditException(
        'Payment would over-credit the invoice shared obligation headroom; preserve captured cash for reconciliation or refund.',
      );
    }
  }
  const status = invoiceStatusForPaid(paid, total);
  await tx.invoices.updateMany({
    where: {
      id: invoiceId,
      tenant_id: tenantId,
      deleted_at: null,
      ...(opts.scopeWhere ?? {}),
    },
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

export async function setInvoiceStatusFromCurrentPaid(
  tx: Tx,
  tenantId: string,
  invoiceId: string,
  opts: {
    enforceNoOverCredit?: boolean;
    scopeWhere?: Prisma.invoicesWhereInput;
    requireMatch?: boolean;
  } = {},
): Promise<string | null> {
  await lockAndAssertInvoiceRelations(tx, {
    tenantId,
    invoiceId,
    context: 'Invoice status update',
  });
  return setLockedInvoiceStatusFromCurrentPaid(tx, tenantId, invoiceId, opts);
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
  const locked = await lockAndAssertInvoiceRelations(tx, {
    tenantId,
    invoiceId,
    context: 'Invoice credit',
  });
  return creditLockedInvoice(tx, locked, amount);
}

/** Stage one scalar credit after an exact same-transaction invoice proof. */
export async function creditLockedInvoice(
  tx: Tx,
  locked: LockedInvoiceRelations,
  amount: Prisma.Decimal | number | string | null | undefined,
): Promise<string | null> {
  if (locked.tx !== tx) {
    throw new ConflictException(
      'Invoice relation lock does not belong to this transaction',
    );
  }
  const { tenantId, invoiceId } = locked;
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
      deleted_at: null,
      status: { notIn: TERMINAL_CREDIT_STATUSES },
    };
  } else {
    // R73: a NEGATIVE amount is a reversal (payment-recredit). Guard the atomic
    // decrement with amount_paid >= |amount| so it can NEVER drive amount_paid
    // below zero. Without this, a double-reversal — a manual refund already
    // zeroed amount_paid, then a payment PATCH re-reverses the SAME credit —
    // stored a negative amount_paid, so the maintained balance (total - paid)
    // showed 2x owed (parent over-billed) and Σ amount_paid understated collected
    // revenue. Mirrors reverseInvoiceCreditForRefund's { amount_paid: { gte } }.
    where = {
      id: invoiceId,
      tenant_id: tenantId,
      deleted_at: null,
      amount_paid: { gte: paymentAmount.abs() },
    };
  }
  const claimed = await tx.invoices.updateMany({
    where,
    data: { amount_paid: { increment: paymentAmount } },
  });
  if (claimed.count === 0) return null;

  // Revalidate shared headroom after the increment, including aid and pending
  // reservations. The typed refusal rolls back the whole transaction so captured
  // cash can use the existing quarantine/recovery contract.
  return setLockedInvoiceStatusFromCurrentPaid(tx, tenantId, invoiceId, {
    enforceNoOverCredit: paymentAmount.greaterThan(0),
  });
}
