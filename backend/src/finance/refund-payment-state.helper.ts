import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';

type Tx = Prisma.TransactionClient;

export interface RefundPaymentState {
  id: string;
  amount: unknown;
  status: string;
  invoice_id: string | null;
  metadata: unknown;
}

const cents = (value: unknown): number =>
  Math.round((Number(value) || 0) * 100);

export function readStripeRefundedAmount(metadata: unknown): number {
  if (!metadata || typeof metadata !== 'object' || Array.isArray(metadata)) {
    return 0;
  }
  const amount = Number((metadata as Record<string, unknown>).refunded_amount);
  return Number.isFinite(amount) && amount > 0
    ? Math.round(amount * 100) / 100
    : 0;
}

/**
 * Lock and re-read the source payment before reversing a refund. Different
 * refund rows for one payment can be processed concurrently; without this
 * stable lock both can compute the same cumulative total and lose one refund.
 */
export async function lockRefundPayment(
  tx: Tx,
  tenantId: string,
  paymentId: string,
): Promise<RefundPaymentState> {
  const locked = await tx.$queryRaw<{ id: string }[]>`
    SELECT id FROM payments
    WHERE id = ${paymentId}::uuid
      AND tenant_id = ${tenantId}::uuid
      AND deleted_at IS NULL
    FOR UPDATE`;
  if (!locked.length) throw new NotFoundException('Payment not found');

  const payment = await tx.payments.findFirst({
    where: { id: paymentId, tenant_id: tenantId, deleted_at: null },
    select: {
      id: true,
      amount: true,
      status: true,
      invoice_id: true,
      metadata: true,
    },
  });
  if (!payment) throw new NotFoundException('Payment not found');
  if (payment.status !== 'completed' && payment.status !== 'paid') {
    throw new BadRequestException(
      `Cannot process a refund for payment status '${payment.status}'`,
    );
  }
  return payment;
}

/**
 * Persist cumulative MANUAL-refund state after the invoice reversal. Partial
 * refunds stay money-received (`completed`) so later legitimate partials remain
 * possible; only a cumulative refund equal to the captured amount is terminal.
 * The unbounded DB aggregate avoids a take:N undercount.
 */
/**
 * This module computes in integer cents (see `cents()`); `cumulativeAmount` is
 * that cents value converted back for the caller, never a float accumulation.
 */
export interface ManualRefundOutcome {
  cumulativeAmount: number; // justified: integer-cents value converted for the caller
  fullyRefunded: boolean;
}

export async function recordManualRefundOnPayment(
  tx: Tx,
  tenantId: string,
  payment: RefundPaymentState,
): Promise<ManualRefundOutcome> {
  // justified: integer-cents result
  const aggregate = await tx.refunds.aggregate({
    _sum: { amount: true },
    where: {
      tenant_id: tenantId,
      payment_id: payment.id,
      status: 'processed',
      deleted_at: null,
    },
  });
  const manualCents = cents(aggregate._sum.amount);
  const base =
    payment.metadata &&
    typeof payment.metadata === 'object' &&
    !Array.isArray(payment.metadata)
      ? (payment.metadata as Record<string, unknown>)
      : {};
  // Stripe's signed webhook owns `refunded_amount`; manual processing owns the
  // sibling field below. Add both only for terminal-state/headroom decisions.
  const cumulativeCents =
    manualCents + cents(readStripeRefundedAmount(payment.metadata));
  const capturedCents = cents(payment.amount);
  if (
    capturedCents <= 0 ||
    cumulativeCents <= 0 ||
    cumulativeCents > capturedCents
  ) {
    throw new BadRequestException(
      'Processed refund total is inconsistent with the captured payment amount',
    );
  }

  const fullyRefunded = cumulativeCents === capturedCents;
  const updated = await tx.payments.updateMany({
    where: {
      id: payment.id,
      tenant_id: tenantId,
      status: payment.status,
    },
    data: {
      status: fullyRefunded ? 'refunded' : payment.status,
      metadata: {
        ...base,
        // Keep this separate from Stripe's `refunded_amount`: the webhook uses
        // that field to calculate Stripe's cumulative delta specifically.
        manual_refunded_amount: manualCents / 100,
      },
      updated_at: new Date(),
    },
  });
  if (updated.count !== 1) {
    throw new BadRequestException(
      'Payment changed while the refund was being processed',
    );
  }
  return {
    cumulativeAmount: cumulativeCents / 100,
    fullyRefunded,
  };
}

/**
 * A processed credit-note refund must mint the spendable asset in the SAME
 * transaction as the refund claim/reversal. The approved->processed CAS admits
 * exactly one caller; any create failure rolls the whole refund back.
 */
export async function mintCreditNote(
  tx: Tx,
  tenantId: string,
  refund: {
    id: string;
    student_id: string;
    refund_method: string | null;
    currency: string;
    reason: string | null;
  },
  // justified: already rounded to 2dp by the caller
  // (refunds-workflow.service.ts: Math.round(Number(refund.amount) * 100) / 100)
  // and credit_notes.amount is @db.Decimal(10, 2), so the value is exactly
  // representable at the column scale. This signature is the pre-existing
  // behaviour lifted into a helper, not a new float-money path.
  amount: number, // justified: pre-rounded to 2dp; column is Decimal(10,2)
  createdBy: string,
): Promise<void> {
  if (refund.refund_method !== 'credit_note') return;
  await tx.credit_notes.create({
    data: {
      tenant_id: tenantId,
      student_id: refund.student_id,
      refund_id: refund.id,
      amount,
      remaining_balance: amount,
      currency: refund.currency,
      reason: refund.reason,
      status: 'active',
      created_by: createdBy,
    },
  });
}
