import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { creditLockedRequired } from './required-invoice-credit.helper';
import { assertNoOverCollection } from './payments-invoice-guards';
import { sameExplicitCurrency } from './currency-default';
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
import { appendOverpaymentDebit } from './overpayment-credit-debit-ledger.helper';
import { assertNoLiveOrAppliedReversal } from './payment-reversal-core.helper';
import {
  fixedMoneyFromMinorUnits,
  minorUnitsFromMoney,
} from './exact-decimal.helper';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import {
  invoiceOrganizationWhere,
  paymentOrganizationWhere,
} from './finance-organization-scope.helper';
import {
  lockAndAssertInvoiceRelations,
  lockAndAssertPaymentRelations,
  type LockedInvoiceRelations,
} from './finance-exact-relation-guard.helper';
import { lockAndAssertPaymentPlanRelations } from './finance-exact-payment-plan-guard.helper';
import { assertPaymentProvenanceUpdate } from './payment-provenance-guard';
import {
  lockLinkedInstallment,
  reverseLinkedInstallment,
  restoreLinkedInstallment,
  addInstallmentReversalMarker,
  removeInstallmentReversalMarker,
  hasInstallmentReversalMarker,
  readInstallmentReversalMarker,
  type LockedLinkedInstallment,
} from './payment-installment-reversal.helper';

type Tx = Prisma.TransactionClient;
type InvoiceAllocation = {
  invoice_id: string;
  amount: string;
};

/**
 * Treat a payment as crediting an invoice only when it is in a "money received"
 * state. Create/reconcile credit on 'completed'; this mirrors that so a PATCH
 * that flips completed→failed (or back) reverses/re-applies the right amount.
 */
function contributesToInvoice(status: string | null | undefined): boolean {
  return status === 'completed' || status === 'paid';
}

function negateExactMoney(value: unknown): string {
  const cents = minorUnitsFromMoney(value);
  if (cents === null || cents <= 0n) {
    throw new BadRequestException('Payment allocation amount is not exact');
  }
  return fixedMoneyFromMinorUnits(-cents);
}

function hasIrreversibleOverpaymentCorrection(metadata: unknown): boolean {
  if (!metadata || typeof metadata !== 'object' || Array.isArray(metadata)) {
    return false;
  }
  const debits = (metadata as Record<string, unknown>).overpayment_debits;
  return (
    Array.isArray(debits) &&
    debits.some(
      (entry) =>
        !!entry &&
        typeof entry === 'object' &&
        !Array.isArray(entry) &&
        (entry as Record<string, unknown>).kind === 'correction',
    )
  );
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
      const cents = minorUnitsFromMoney((a as Record<string, unknown>).amount);
      if (typeof inv === 'string' && inv && cents !== null && cents > 0n) {
        out.push({
          invoice_id: inv,
          amount: fixedMoneyFromMinorUnits(cents),
        });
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
  await lockAndAssertPaymentRelations(tx, {
    tenantId,
    paymentId: id,
    context: 'Payment update',
    actorScope,
  });
  const existing = await tx.payments.findFirst({
    where: {
      id,
      tenant_id: tenantId,
      deleted_at: null,
      ...paymentOrganizationWhere(actorScope, tenantId),
    },
    select: {
      amount: true,
      status: true,
      invoice_id: true,
      student_id: true,
      metadata: true,
      currency: true,
      payment_method: true,
      payment_reference: true,
      payment_date: true,
    },
  });
  if (!existing) throw new NotFoundException('Payment not found');
  if (expectedStatus !== undefined && existing.status !== expectedStatus) {
    throw new ConflictException(
      `Receipt changed to ${existing.status ?? 'unavailable'} while updating`,
    );
  }

  // Provider references are callback/refund identities, not editable ledger
  // labels. Keep the narrow manual-reference backfill exception (a manual row
  // with no provider method/reference), but fail closed before any invoice
  // reversal when a PATCH would rebind an external capture.
  assertPaymentProvenanceUpdate({
    existingMethod: existing.payment_method,
    existingReference: existing.payment_reference,
    requestedMethod: data.payment_method,
    requestedReference: data.payment_reference,
  });

  // The id stays the same; resolve the OLD and NEW (invoice, amount, status).
  const oldInvoiceId = existing.invoice_id ?? null;
  const oldAmountCents = minorUnitsFromMoney(existing.amount);
  if (oldAmountCents === null || oldAmountCents <= 0n) {
    throw new BadRequestException('Payment amount is not exact and positive');
  }
  const oldAmount = fixedMoneyFromMinorUnits(oldAmountCents);
  const oldCredits = contributesToInvoice(existing.status);

  const newInvoiceId =
    data.invoice_id === undefined
      ? oldInvoiceId
      : ((data.invoice_id as string | null) ?? null);
  const newAmountCents =
    data.amount === undefined
      ? oldAmountCents
      : minorUnitsFromMoney(data.amount);
  if (newAmountCents === null || newAmountCents <= 0n) {
    throw new BadRequestException('Payment amount is not exact and positive');
  }
  const newAmount = fixedMoneyFromMinorUnits(newAmountCents);
  const newStatusRaw =
    data.status === undefined
      ? existing.status
      : (data.status as string | null);
  const newCredits = contributesToInvoice(newStatusRaw);
  const ledgerShapeChanged =
    newInvoiceId !== oldInvoiceId ||
    newAmountCents !== oldAmountCents ||
    newCredits !== oldCredits;
  const reversalMarker = readInstallmentReversalMarker(existing.metadata);
  const reversalMarkerPresent = hasInstallmentReversalMarker(existing.metadata);
  if (reversalMarkerPresent && !reversalMarker) {
    throw new ConflictException(
      'Payment installment reversal marker is malformed',
    );
  }
  const linkedInstallment: LockedLinkedInstallment | null = ledgerShapeChanged
    ? await lockLinkedInstallment(
        tx,
        tenantId,
        id,
        actorScope,
        existing.metadata,
      )
    : null;
  if (
    ledgerShapeChanged &&
    !oldCredits &&
    newCredits &&
    reversalMarker &&
    !linkedInstallment
  ) {
    throw new ConflictException(
      'Payment installment reversal constituent could not be restored',
    );
  }
  if (
    linkedInstallment &&
    (newInvoiceId !== oldInvoiceId || newAmountCents !== oldAmountCents)
  ) {
    throw new BadRequestException(
      'A linked installment payment cannot change its invoice or amount',
    );
  }
  const overpaymentAllocation = ledgerShapeChanged
    ? readOverpaymentCorrectionAllocation(
        existing.metadata,
        oldAmount,
        oldInvoiceId,
      )
    : null;
  if (
    overpaymentAllocation &&
    (!oldCredits ||
      newStatusRaw !== 'failed' ||
      newInvoiceId !== oldInvoiceId ||
      newAmountCents !== oldAmountCents)
  ) {
    throw new BadRequestException(
      'An overpayment credit can only be corrected from received to failed without changing its amount or invoice',
    );
  }
  if (
    ledgerShapeChanged &&
    hasIrreversibleOverpaymentCorrection(existing.metadata)
  ) {
    throw new BadRequestException(
      'A corrected overpayment cannot be re-credited automatically',
    );
  }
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
    newAmountCents === oldAmountCents &&
    newCredits;
  let correctionMetadata: unknown = existing.metadata;
  if (ledgerShapeChanged && oldCredits && overpaymentAllocation) {
    const invoiceCents = minorUnitsFromMoney(
      overpaymentAllocation.invoiceAmount,
    );
    const creditCents = minorUnitsFromMoney(
      overpaymentAllocation.creditNoteAmount,
    );
    if (invoiceCents === null || creditCents === null) {
      throw new BadRequestException(
        'Payment overpayment correction debit was not exact',
      );
    }
    correctionMetadata = appendOverpaymentDebit(
      existing.metadata,
      {
        invoiceId: overpaymentAllocation.invoiceId,
        invoiceCents,
        creditNoteId: overpaymentAllocation.creditNoteId,
        creditCents,
      },
      {
        kind: 'correction',
        sourceId: id,
        invoiceCents,
        creditCents,
      },
    );
    if (!correctionMetadata) {
      throw new BadRequestException(
        'Payment overpayment correction debit was not exact',
      );
    }
  }
  let metadata = preparePaymentMetadataUpdate({
    existingMetadata: correctionMetadata,
    requestedMetadata: data.metadata,
    rewriteAllocations:
      !!overpaymentAllocation || (allocations.length > 0 && !useAllocations),
    removeOverpaymentAllocation: !!overpaymentAllocation,
    newCredits,
    newInvoiceId,
    newAmount,
  });
  if (linkedInstallment && oldCredits && !newCredits) {
    metadata = addInstallmentReversalMarker(
      metadata ?? existing.metadata,
      linkedInstallment,
    );
  } else if (linkedInstallment && !oldCredits && newCredits && reversalMarker) {
    metadata = removeInstallmentReversalMarker(metadata ?? existing.metadata);
  }
  // payment_method is money identity for a reversal: the reversal binding and
  // the DB money guard (20261108150100) both refuse its change, so refuse it
  // here with the same typed conflict before any write. The provenance guard
  // above only covers provider methods, not manual-method changes.
  if (
    data.payment_method !== undefined &&
    data.payment_method !== existing.payment_method
  ) {
    await assertNoLiveOrAppliedReversal(tx, tenantId, id);
  }
  if (ledgerShapeChanged) {
    if (oldInvoiceId) {
      const sourceInvoice = await tx.invoices.findFirst({
        where: {
          id: oldInvoiceId,
          tenant_id: tenantId,
          deleted_at: null,
          ...invoiceOrganizationWhere(actorScope, tenantId),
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
    await assertNoLiveOrAppliedReversal(tx, tenantId, id);
  }
  if (metadata !== undefined) {
    data = { ...data, metadata: metadata as Prisma.InputJsonValue };
  } else if (data.metadata !== undefined) {
    data = { ...data };
    delete data.metadata;
  }

  // Retain exact same-transaction capabilities for every scalar or split
  // invoice that this correction can debit or credit. Full relation predicates
  // must not run between the staged payment/invoice/CN writes; these initial
  // proofs authorize only the bounded low-level scalar writes below, followed
  // by a final whole-graph proof before success.
  const affectedInvoiceIds = new Set<string>();
  if (oldInvoiceId) affectedInvoiceIds.add(oldInvoiceId);
  if (newInvoiceId) affectedInvoiceIds.add(newInvoiceId);
  for (const allocation of allocations) {
    affectedInvoiceIds.add(allocation.invoice_id);
  }
  const invoiceLocks = new Map<string, LockedInvoiceRelations>();
  for (const invoiceId of [...affectedInvoiceIds].sort()) {
    invoiceLocks.set(
      invoiceId,
      await lockAndAssertInvoiceRelations(tx, {
        tenantId,
        invoiceId,
        context: 'Payment update affected invoice',
        actorScope,
      }),
    );
  }
  const requireInvoiceLock = (invoiceId: string): LockedInvoiceRelations => {
    const locked = invoiceLocks.get(invoiceId);
    if (!locked) {
      throw new ConflictException(
        'Payment update invoice lock was not retained',
      );
    }
    return locked;
  };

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
        ...invoiceOrganizationWhere(actorScope, tenantId),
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
    // FR-009: an unrecorded unit on either side never matches (no KES default).
    if (!sameExplicitCurrency(target.currency, existing.currency)) {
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
        requireInvoiceLock(overpaymentAllocation.invoiceId),
      );
    } else if (allocations.length > 0) {
      for (const a of allocations) {
        await creditLockedRequired(
          tx,
          requireInvoiceLock(a.invoice_id),
          negateExactMoney(a.amount),
        );
      }
    } else if (oldInvoiceId) {
      await creditLockedRequired(
        tx,
        requireInvoiceLock(oldInvoiceId),
        fixedMoneyFromMinorUnits(-oldAmountCents),
      );
    }
    if (linkedInstallment && !newCredits) {
      await reverseLinkedInstallment(
        tx,
        linkedInstallment,
        tenantId,
        id,
        oldAmount,
      );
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
        ...invoiceOrganizationWhere(actorScope, tenantId),
      },
      select: { amount_paid: true, total_amount: true },
    });
    if (target) {
      const paidCents = minorUnitsFromMoney(target.amount_paid);
      const totalCents = minorUnitsFromMoney(target.total_amount);
      if (paidCents === null || totalCents === null || totalCents < 0n) {
        throw new BadRequestException('Invoice money is not exact');
      }
      const projected = paidCents + newAmountCents;
      if (projected > totalCents) {
        throw new BadRequestException(
          `Payment would over-credit invoice: projected paid (${fixedMoneyFromMinorUnits(projected)}) exceeds total (${fixedMoneyFromMinorUnits(totalCents)}).`,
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
      await creditLockedRequired(
        tx,
        requireInvoiceLock(a.invoice_id),
        a.amount,
      );
    }
  } else if (ledgerShapeChanged && newCredits && newInvoiceId) {
    await creditLockedRequired(tx, requireInvoiceLock(newInvoiceId), newAmount);
    // The pre-check above (96-111) reads amount_paid BEFORE this increment, so
    // two concurrent PATCHes both see the stale total, both pass, and both
    // credit → over-credit past total (TOCTOU). The atomic {increment}
    // serializes on the invoice row lock, so re-reading AFTER our own increment
    // sees the true post-serialization total; reject (rolling the tx back) if a
    // positive credit pushed paid past total. Mirrors the create path.
    await assertNoOverCollection(tx, tenantId, newInvoiceId);
  }

  if (linkedInstallment && !oldCredits && newCredits) {
    await restoreLinkedInstallment(
      tx,
      linkedInstallment,
      tenantId,
      id,
      newAmount,
      existing.payment_date,
    );
  }

  await lockAndAssertPaymentRelations(tx, {
    tenantId,
    paymentId: id,
    context: 'Payment update final graph',
    actorScope,
  });
  for (const invoiceId of [...affectedInvoiceIds].sort()) {
    await lockAndAssertInvoiceRelations(tx, {
      tenantId,
      invoiceId,
      context: 'Payment update final invoice graph',
      actorScope,
    });
  }
  if (linkedInstallment) {
    await lockAndAssertPaymentPlanRelations(tx, {
      tenantId,
      planId: linkedInstallment.plan.id,
      context: 'Payment update final installment graph',
      actorScope,
    });
  }

  return updated;
}
