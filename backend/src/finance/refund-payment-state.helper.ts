import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  fixedMoneyFromMinorUnits,
  minorUnitsFromMoney,
} from './exact-decimal.helper';

type Tx = Prisma.TransactionClient;

export interface RefundPaymentState {
  id: string;
  amount: unknown;
  status: string;
  invoice_id: string | null;
  payment_method: string;
  metadata: unknown;
}

export function readStripeRefundedAmount(metadata: unknown): string {
  if (metadata == null) return '0.00';
  if (typeof metadata !== 'object' || Array.isArray(metadata)) {
    throw new BadRequestException('Stripe refund history is not canonical');
  }
  const record = metadata as Record<string, unknown>;
  if (!Object.prototype.hasOwnProperty.call(record, 'refunded_amount')) {
    return '0.00';
  }
  const amount = minorUnitsFromMoney(record.refunded_amount);
  if (amount === null || amount < 0n) {
    throw new BadRequestException('Stripe refund history is not canonical');
  }
  return fixedMoneyFromMinorUnits(amount);
}

export function readStripeDisputedAmount(metadata: unknown): string {
  if (metadata == null) return '0.00';
  if (typeof metadata !== 'object' || Array.isArray(metadata)) {
    throw new BadRequestException('Stripe dispute history is not canonical');
  }
  const record = metadata as Record<string, unknown>;
  if (!Object.prototype.hasOwnProperty.call(record, 'stripe_disputed_amount')) {
    return '0.00';
  }
  const amount = minorUnitsFromMoney(record.stripe_disputed_amount);
  if (amount === null || amount < 0n) {
    throw new BadRequestException('Stripe dispute history is not canonical');
  }
  return fixedMoneyFromMinorUnits(amount);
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
      payment_method: true,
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
export interface ManualRefundOutcome {
  cumulativeAmount: string;
  fullyRefunded: boolean;
}

export async function recordManualRefundOnPayment(
  tx: Tx,
  tenantId: string,
  payment: RefundPaymentState,
): Promise<ManualRefundOutcome> {
  const aggregate = await tx.refunds.aggregate({
    _sum: { amount: true },
    where: {
      tenant_id: tenantId,
      payment_id: payment.id,
      status: 'processed',
      deleted_at: null,
    },
  });
  const manualCents = minorUnitsFromMoney(aggregate._sum.amount ?? '0.00');
  const base =
    payment.metadata &&
    typeof payment.metadata === 'object' &&
    !Array.isArray(payment.metadata)
      ? (payment.metadata as Record<string, unknown>)
      : {};
  // Stripe's signed webhook owns `refunded_amount`; manual processing owns the
  // sibling field below. Add both only for terminal-state/headroom decisions.
  const stripeCents = minorUnitsFromMoney(
    payment.payment_method === 'stripe'
      ? readStripeRefundedAmount(payment.metadata)
      : '0.00',
  );
  const disputedCents = minorUnitsFromMoney(
    payment.payment_method === 'stripe'
      ? readStripeDisputedAmount(payment.metadata)
      : '0.00',
  );
  const capturedCents = minorUnitsFromMoney(payment.amount);
  if (
    manualCents === null ||
    stripeCents === null ||
    disputedCents === null ||
    capturedCents === null ||
    capturedCents <= 0n
  ) {
    throw new BadRequestException(
      'Processed refund total is inconsistent with the captured payment amount',
    );
  }
  const cumulativeCents = manualCents + stripeCents;
  if (
    cumulativeCents <= 0n ||
    cumulativeCents > capturedCents ||
    cumulativeCents + disputedCents > capturedCents
  ) {
    throw new BadRequestException(
      'Processed refund total is inconsistent with the captured payment amount',
    );
  }

  const fullyRefunded = cumulativeCents === capturedCents;
  const effectiveReversal = cumulativeCents + disputedCents;
  const fullyDisputed =
    disputedCents > 0n && effectiveReversal >= capturedCents;
  const nextStatus = fullyRefunded
    ? 'refunded'
    : fullyDisputed
      ? 'disputed'
      : payment.status;
  const updated = await tx.payments.updateMany({
    where: {
      id: payment.id,
      tenant_id: tenantId,
      status: payment.status,
    },
    data: {
      status: nextStatus,
      metadata: {
        ...base,
        // Keep this separate from Stripe's `refunded_amount`: the webhook uses
        // that field to calculate Stripe's cumulative delta specifically.
        manual_refunded_amount: fixedMoneyFromMinorUnits(manualCents),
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
    cumulativeAmount: fixedMoneyFromMinorUnits(cumulativeCents),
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
  amount: Prisma.Decimal.Value,
  createdBy: string,
): Promise<void> {
  if (refund.refund_method !== 'credit_note') return;
  const amountMinorUnits = minorUnitsFromMoney(amount);
  if (amountMinorUnits === null || amountMinorUnits <= 0n) {
    throw new BadRequestException('Refund amount must be exact and positive');
  }
  const exactAmount = fixedMoneyFromMinorUnits(amountMinorUnits);
  await tx.credit_notes.create({
    data: {
      tenant_id: tenantId,
      student_id: refund.student_id,
      refund_id: refund.id,
      amount: exactAmount,
      remaining_balance: exactAmount,
      currency: refund.currency,
      reason: refund.reason,
      status: 'active',
      created_by: createdBy,
    },
  });
}
