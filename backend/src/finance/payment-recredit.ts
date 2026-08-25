import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { creditRequired } from './required-invoice-credit.helper';
import { assertNoOverCollection } from './payments-invoice-guards';
import { DEFAULT_CURRENCY } from './currency-default';
import { TERMINAL_CREDIT_STATUSES } from './invoice-status';
import {
  assertNoRefundMetadataForLedgerChange,
  preparePaymentMetadataUpdate,
  readStrictInvoiceAllocations,
} from './payment-update-metadata.helper';
import {
  readOverpaymentCorrectionAllocation,
  reverseOverpaymentForCorrection,
} from './payment-overpayment-correction.helper';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import {
  invoiceOrganizationWhere,
  paymentOrganizationSql,
  paymentOrganizationWhere,
} from './finance-organization-scope.helper';

type Tx = Prisma.TransactionClient;
type InvoiceAllocation = {
  invoice_id: string;
  amount: number; // justified: converted server-owned allocation value
};

/**
 * Treat a payment as crediting an invoice only when it is in a "money received"
 * state. Create/reconcile credit on 'completed'; this mirrors that so a PATCH
 * that flips completed→failed (or back) reverses/re-applies the right amount.
 */
function contributesToInvoice(status: string | null | undefined): boolean {
  return status === 'completed' || status === 'paid';
}

/**
 * Parse `payments.metadata.invoice_allocations` (written by the multi-invoice
 * reconciler) into a clean list of {invoice_id, amount>0}. Empty for a
 * single-invoice payment or any malformed/legacy metadata.
 */
export function readInvoiceAllocations(metadata: unknown): InvoiceAllocation[] {
  if (!metadata || typeof metadata !== 'object') return [];
  const raw = (metadata as Record<string, unknown>).invoice_allocations;
  if (!Array.isArray(raw)) return [];
  const out: InvoiceAllocation[] = [];
  for (const a of raw) {
    if (a && typeof a === 'object') {
      const inv = (a as Record<string, unknown>).invoice_id;
      const amt = Number((a as Record<string, unknown>).amount);
      if (typeof inv === 'string' && inv && Number.isFinite(amt) && amt > 0) {
        out.push({ invoice_id: inv, amount: amt });
      }
    }
  }
  return out;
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
  expectedStatus?: string | null,
  actorScope?: ActorOrganizationScope,
) {
  // Serialize corrections to one payment before reading its OLD contribution.
  // Without this lock, two transactions can both reverse the same stale amount
  // and then independently re-credit, leaving invoice.amount_paid greater than
  // the sole surviving payment amount. The caller always runs this helper in a
  // transaction, so the row lock is held until the ledger update commits.
  await tx.$queryRaw(
    Prisma.sql`SELECT p.id FROM payments p
      WHERE p.id = ${id}::uuid AND p.tenant_id = ${tenantId}::uuid
      ${paymentOrganizationSql(actorScope)}
      FOR UPDATE`,
  );
  const existing = await tx.payments.findFirst({
    where: {
      id,
      tenant_id: tenantId,
      deleted_at: null,
      ...paymentOrganizationWhere(actorScope),
    },
    select: {
      amount: true,
      status: true,
      invoice_id: true,
      student_id: true,
      metadata: true,
      currency: true,
    },
  });
  if (!existing) throw new NotFoundException('Payment not found');
  if (expectedStatus !== undefined && existing.status !== expectedStatus) {
    throw new ConflictException(
      `Receipt changed to ${existing.status ?? 'unavailable'} while updating`,
    );
  }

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
  const ledgerShapeChanged =
    newInvoiceId !== oldInvoiceId ||
    newAmount !== oldAmount ||
    newCredits !== oldCredits;
  const overpaymentAllocation = ledgerShapeChanged
    ? readOverpaymentCorrectionAllocation(
        existing.metadata,
        oldAmount,
        oldInvoiceId,
      )
    : null;
  // Ledger mutations require the raw split to be canonical. The exported
  // tolerant reader remains for non-mutating consumers and legacy inspection.
  const allocations = ledgerShapeChanged
    ? overpaymentAllocation
      ? [
          {
            invoice_id: overpaymentAllocation.invoiceId,
            amount: overpaymentAllocation.invoiceAmount,
          },
        ]
      : readStrictInvoiceAllocations(existing.metadata, oldAmount, oldInvoiceId)
    : readInvoiceAllocations(existing.metadata);
  const useAllocations =
    !overpaymentAllocation &&
    allocations.length > 0 &&
    newInvoiceId === oldInvoiceId &&
    newAmount === oldAmount;
  const metadata = preparePaymentMetadataUpdate({
    existingMetadata: existing.metadata,
    requestedMetadata: data.metadata,
    rewriteAllocations:
      !!overpaymentAllocation || (allocations.length > 0 && !useAllocations),
    removeOverpaymentAllocation: !!overpaymentAllocation,
    newCredits,
    newInvoiceId,
    newAmount,
  });
  if (ledgerShapeChanged) {
    if (oldInvoiceId) {
      const sourceInvoice = await tx.invoices.findFirst({
        where: {
          id: oldInvoiceId,
          tenant_id: tenantId,
          deleted_at: null,
          ...invoiceOrganizationWhere(actorScope),
        },
        select: { id: true },
      });
      if (!sourceInvoice) throw new NotFoundException('Invoice not found');
    }
    const processedRefund = await tx.refunds.findFirst({
      where: {
        tenant_id: tenantId,
        payment_id: id,
        status: 'processed',
      },
      select: { id: true },
    });
    if (processedRefund) {
      throw new BadRequestException(
        'Payment ledger fields cannot change after refund activity',
      );
    }
    assertNoRefundMetadataForLedgerChange(existing.metadata);
  }
  if (metadata !== undefined) {
    data = { ...data, metadata: metadata as Prisma.InputJsonValue };
  } else if (data.metadata !== undefined) {
    data = { ...data };
    delete data.metadata;
  }

  // R75-02: validate a re-pointed invoice belongs to the caller tenant before
  // writing — UNCONDITIONAL on any invoice_id change. The old `&& newCredits`
  // gate only fired for completed/paid statuses, so a tenant-A FINANCE user
  // could PATCH their own payment with { invoice_id: <tenant-B>, status:
  // 'verified' } (a non-crediting status), skip the check, and then leak
  // tenant-B's invoice via findOne's `include: { invoices: true }`. The DB
  // role bypasses RLS, so any provided cross-tenant FK must be verified here.
  if (newInvoiceId && newInvoiceId !== oldInvoiceId) {
    const target = await tx.invoices.findFirst({
      where: {
        id: newInvoiceId,
        tenant_id: tenantId,
        deleted_at: null,
        ...invoiceOrganizationWhere(actorScope),
      },
      select: { id: true, student_id: true, currency: true, status: true },
    });
    if (!target) throw new NotFoundException('Invoice not found');
    if (newCredits && TERMINAL_CREDIT_STATUSES.includes(target.status)) {
      throw new BadRequestException('Invoice is terminal or unavailable');
    }
    // R118: mirror the create-path invariant (payments-write) — a payment may
    // only be re-pointed to an invoice for the SAME student, else student A's
    // cash would settle student B's balance (ledger pollution).
    if (target.student_id !== existing.student_id) {
      throw new BadRequestException(
        'Payment student_id does not match the invoice student',
      );
    }
    // Re-pointing must preserve the currency invariant too. Without this, a
    // KES payment can numerically settle a USD invoice for the same student.
    if (
      (target.currency || DEFAULT_CURRENCY) !==
      (existing.currency || DEFAULT_CURRENCY)
    ) {
      throw new BadRequestException(
        'Payment currency does not match the invoice currency',
      );
    }
  }

  // 1. Reverse the old contribution — across each recorded allocation when the
  // payment was reconciled across multiple invoices, else the single scalar.
  if (ledgerShapeChanged && oldCredits) {
    if (overpaymentAllocation) {
      await reverseOverpaymentForCorrection(
        tx,
        tenantId,
        overpaymentAllocation,
      );
    } else if (allocations.length > 0) {
      for (const a of allocations) {
        await creditRequired(tx, tenantId, a.invoice_id, -a.amount);
      }
    } else if (oldInvoiceId) {
      await creditRequired(tx, tenantId, oldInvoiceId, -oldAmount);
    }
  }

  // R-over-balance: mirror the create-path guard (payments-write:64-71). A bare
  // PATCH could raise a payment's amount (or re-point/flip it to crediting) and
  // over-credit the invoice past its total — the create path rejects that. Read
  // the target invoice's total + its CURRENT amount_paid (already net of the
  // step-1 reversal above) and reject when the new contribution would push paid
  // past total. Rounded to cents to match creditInvoice's accounting.
  if (ledgerShapeChanged && newCredits && newInvoiceId && !useAllocations) {
    const target = await tx.invoices.findFirst({
      where: {
        id: newInvoiceId,
        tenant_id: tenantId,
        ...invoiceOrganizationWhere(actorScope),
      },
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

  // 2. Persist the patch (tenant-scoped). The metadata policy preserves
  // server-owned state and authoritatively rewrites invalidated allocations.
  const updated = await tx.payments.update({
    where: { id, tenant_id: tenantId },
    data,
  });

  // 3. Re-apply the new contribution. A status-only correction of a multi-invoice
  // payment re-credits EACH original allocation (symmetric with the reversal);
  // it cannot over-balance since it restores exactly what was just reversed.
  if (ledgerShapeChanged && newCredits && useAllocations) {
    for (const a of allocations) {
      await creditRequired(tx, tenantId, a.invoice_id, a.amount);
    }
  } else if (ledgerShapeChanged && newCredits && newInvoiceId) {
    await creditRequired(tx, tenantId, newInvoiceId, newAmount);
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
