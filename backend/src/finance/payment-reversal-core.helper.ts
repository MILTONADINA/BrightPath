import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { createHash } from 'crypto';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { requireExplicitCurrency } from './currency-default';
import {
  fixedMoneyFromMinorUnits,
  minorUnitsFromMoney,
} from './exact-decimal.helper';
import { lockFinanceTenantWriter } from './finance-exact-relation-guard.helper';
import { organizationScopeSql } from './finance-organization-scope.helper';

type Tx = Prisma.TransactionClient;

/**
 * LB-07 / LB-06-F04: the instruments a finance user may reverse. Provider
 * captures (cards, mobile money, gateways) carry an external identity and are
 * reversed through refund or reconciliation, never through this ledger.
 */
export const MANUAL_REVERSAL_METHODS: readonly string[] = [
  'cash',
  'cheque',
  'bank_transfer',
];

const REVERSAL_OPERATION_KEY =
  /^reversal:([0-9a-f-]{36}):([A-Za-z0-9_-]{8,128})$/i;

/** Require a payment-bound key so a retry cannot request a second reversal. */
export function requirePaymentReversalIdempotencyKey(
  paymentId: string,
  value: string | undefined,
): string {
  const match =
    typeof value === 'string' ? REVERSAL_OPERATION_KEY.exec(value) : null;
  if (!match || match[1].toLowerCase() !== paymentId.toLowerCase()) {
    throw new BadRequestException(
      'A valid payment reversal idempotency key is required',
    );
  }
  return match[0];
}

/** Stable digest of the request facts a replayed key must match exactly. */
export function paymentReversalDigest(
  paymentId: string,
  reason: string,
): string {
  return createHash('sha256')
    .update(JSON.stringify([paymentId.toLowerCase(), reason]))
    .digest('hex');
}

export interface ReversiblePayment {
  id: string;
  payment_method: string;
  status: string;
  invoice_id: string | null;
  amount: Prisma.Decimal;
  currency: string | null;
  organization_id: string | null;
  student_id: string;
}

export interface ReversalPlan {
  invoiceId: string;
  amount: string;
  currency: string;
  paymentMethod: string;
}

/**
 * Derive the reversal from the stored payment, never from the request. A manual
 * payment credits its invoice by exactly its amount (manual-payment-create), so
 * that single credit is the allocation this ledger undoes.
 */
export function planManualReversal(payment: ReversiblePayment): ReversalPlan {
  const method = payment.payment_method.trim().toLowerCase();
  if (!MANUAL_REVERSAL_METHODS.includes(method)) {
    throw new BadRequestException(
      'Only manual cash, cheque or bank-transfer payments can be reversed here; provider captures are reversed through refund or reconciliation',
    );
  }
  if (payment.status !== 'completed') {
    throw new ConflictException(
      `Payment with status '${payment.status}' cannot be reversed`,
    );
  }
  if (!payment.invoice_id) {
    throw new ConflictException('Payment has no invoice allocation to reverse');
  }
  const minor = minorUnitsFromMoney(payment.amount);
  if (minor === null || minor <= 0n) {
    throw new BadRequestException('Payment amount must be exact and positive');
  }
  return {
    invoiceId: payment.invoice_id,
    amount: fixedMoneyFromMinorUnits(minor),
    currency: requireExplicitCurrency(payment.currency, 'payment'),
    paymentMethod: method,
  };
}

/**
 * Refuse when the payment has a multi-row allocation ledger. Reversing those
 * needs per-row allocation handling that this slice does not provide. A NULL
 * tenant on a legacy row is treated as present (fail closed).
 */
export async function assertNoAllocationLedger(
  tx: Tx,
  tenantId: string,
  paymentId: string,
): Promise<void> {
  const rows = await tx.$queryRaw<Array<{ found: number }>>(Prisma.sql`
    SELECT 1 AS found FROM payment_allocations
    WHERE payment_id = ${paymentId}::uuid
      AND (tenant_id = ${tenantId}::uuid OR tenant_id IS NULL)
    LIMIT 1`);
  if (rows.length > 0) {
    throw new ConflictException(
      'Payment has an allocation ledger; reversing allocated settlements is not enabled',
    );
  }
}

/** A live refund (anything not rejected) has already moved money out. */
export async function assertNoLiveRefunds(
  tx: Tx,
  tenantId: string,
  paymentId: string,
): Promise<void> {
  const live = await tx.refunds.count({
    where: {
      tenant_id: tenantId,
      payment_id: paymentId,
      deleted_at: null,
      status: { not: 'rejected' },
    },
  });
  if (live > 0) {
    throw new ConflictException(
      'Payment has a refund on record; resolve the refund before reversing the payment',
    );
  }
}

/**
 * A requested or applied reversal owns this payment's ledger effect. Changing
 * the payment's amount, invoice or credit status while one is live would
 * reverse an invoice credit that the reversal has already undone (or would
 * stale the amount the approver is deciding on), so refuse until it is decided
 * or the request is rejected.
 */
export async function assertNoLiveOrAppliedReversal(
  tx: Tx,
  tenantId: string,
  paymentId: string,
): Promise<void> {
  const live = await tx.payment_reversals.findFirst({
    where: {
      tenant_id: tenantId,
      payment_id: paymentId,
      status: { in: ['requested', 'applied'] },
    },
    select: { id: true },
  });
  if (live) {
    throw new ConflictException(
      'Payment has a live or applied reversal; its ledger fields cannot change',
    );
  }
}

/**
 * Serialize every decision on one reversal row. The backend role bypasses RLS,
 * so the explicit tenant and school predicates are carried here and in the
 * following reads.
 */
export async function lockReversalRow(
  tx: Tx,
  id: string,
  tenantId: string,
  actorScope?: ActorOrganizationScope,
): Promise<void> {
  await lockFinanceTenantWriter(tx, tenantId);
  const locked = await tx.$queryRaw<Array<{ id: string }>>(Prisma.sql`
    SELECT r.id FROM payment_reversals r
    WHERE r.id = ${id}::uuid
      AND r.tenant_id = ${tenantId}::uuid
      ${organizationScopeSql(Prisma.sql`r.student_id`, actorScope)}
    FOR UPDATE OF r`);
  if (locked.length !== 1) {
    throw new NotFoundException('Payment reversal not found');
  }
}
