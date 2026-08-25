import {
  BadRequestException,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import type { RefundResult } from './stripe-refund-provider.helper';
import { decimalFromUnknown } from './exact-decimal.helper';

const RESERVATION_YEARS = 10;
const MAX_REFUND_RESERVATIONS = 1_000;

interface ReservationRecord {
  __stripeRefundReservation: true;
  operation_id: string;
  payment_id: string;
  payment_intent_id: string;
  requested_amount: string;
  reserved_amount: string;
  currency: string;
  baseline_refunded_amount: string;
  provider_result?: RefundResult;
}

export interface StripeRefundReservation {
  key: string;
  tenantId: string;
  record: ReservationRecord;
  replayResult?: RefundResult;
}

function reservation(value: unknown): ReservationRecord | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const row = value as Partial<ReservationRecord>;
  return row.__stripeRefundReservation === true &&
    typeof row.operation_id === 'string' &&
    typeof row.payment_id === 'string' &&
    typeof row.payment_intent_id === 'string' &&
    typeof row.requested_amount === 'string' &&
    typeof row.reserved_amount === 'string' &&
    typeof row.currency === 'string' &&
    typeof row.baseline_refunded_amount === 'string'
    ? (row as ReservationRecord)
    : null;
}

function refundedAmount(metadata: unknown): Prisma.Decimal {
  if (!metadata || typeof metadata !== 'object' || Array.isArray(metadata)) {
    return new Prisma.Decimal(0);
  }
  const value = (metadata as Record<string, unknown>).refunded_amount;
  try {
    const amount = decimalFromUnknown(value);
    return amount.greaterThan(0) ? amount : new Prisma.Decimal(0);
  } catch {
    return new Prisma.Decimal(0);
  }
}

export async function reserveStripeRefundOperation(
  prisma: PrismaService,
  args: {
    tenantId: string;
    paymentId: string;
    paymentIntentId: string;
    operationId: string;
    requestedAmount?: string;
    currency: string;
  },
): Promise<StripeRefundReservation> {
  const key = `finance:stripe-refund:${args.tenantId}:${args.paymentId}:${args.operationId}`;
  const path = `/finance/stripe-refund/${args.paymentId}`;
  return prisma.$transaction(async (tx) => {
    const locked = await tx.$queryRaw<Array<{ id: string }>>(Prisma.sql`
      SELECT id FROM payments
      WHERE id = ${args.paymentId}::uuid
        AND tenant_id = ${args.tenantId}::uuid
        AND deleted_at IS NULL
      FOR UPDATE
    `);
    if (!locked.length) throw new NotFoundException('Payment not found');

    const payment = await tx.payments.findFirst({
      where: {
        id: args.paymentId,
        tenant_id: args.tenantId,
        deleted_at: null,
        status: { in: ['completed', 'paid'] },
        payment_method: 'stripe',
        refunds: { none: { status: { not: 'rejected' }, deleted_at: null } },
      },
      select: { amount: true, payment_reference: true, metadata: true },
    });
    if (!payment || payment.payment_reference !== args.paymentIntentId) {
      throw new BadRequestException('Stripe refund payment changed');
    }

    const prior = await tx.idempotency_keys.findUnique({ where: { key } });
    const requestedIdentity = args.requestedAmount ?? 'full';
    if (prior) {
      const record = reservation(prior.response);
      if (
        !record ||
        record.payment_id !== args.paymentId ||
        record.payment_intent_id !== args.paymentIntentId ||
        record.requested_amount !== requestedIdentity ||
        record.currency !== args.currency
      ) {
        throw new BadRequestException(
          'Idempotency-Key was already used for another refund request',
        );
      }
      return {
        key,
        tenantId: args.tenantId,
        record,
        ...(record.provider_result
          ? { replayResult: record.provider_result }
          : {}),
      };
    }

    const rows = await tx.idempotency_keys.findMany({
      where: { tenant_id: args.tenantId, path },
      select: { response: true, created_at: true },
      orderBy: { created_at: 'asc' },
      take: MAX_REFUND_RESERVATIONS + 1,
    });
    if (rows.length > MAX_REFUND_RESERVATIONS) {
      throw new ServiceUnavailableException(
        'Refund reservation history exceeds the safe reconciliation limit',
      );
    }
    const records = rows
      .map((row) => reservation(row.response))
      .filter((row): row is ReservationRecord => row !== null);
    const webhookRefunded = refundedAmount(payment.metadata);
    const baseline = records.length
      ? new Prisma.Decimal(records[0].baseline_refunded_amount)
      : webhookRefunded;
    const reserved = records
      .filter((row) => row.provider_result?.status !== 'failed')
      .reduce(
        (sum, row) => sum.plus(row.reserved_amount),
        new Prisma.Decimal(0),
      );
    const committed = Prisma.Decimal.max(
      webhookRefunded,
      baseline.plus(reserved),
    );
    const captured = new Prisma.Decimal(payment.amount ?? 0);
    const remaining = captured.minus(committed);
    const requested = args.requestedAmount
      ? new Prisma.Decimal(args.requestedAmount)
      : remaining;
    if (
      !remaining.greaterThan(0) ||
      !requested.greaterThan(0) ||
      requested.greaterThan(remaining)
    ) {
      throw new BadRequestException(
        `Refund amount exceeds the exact remaining Stripe headroom ${Prisma.Decimal.max(remaining, 0).toFixed(2)}`,
      );
    }

    const record: ReservationRecord = {
      __stripeRefundReservation: true,
      operation_id: args.operationId,
      payment_id: args.paymentId,
      payment_intent_id: args.paymentIntentId,
      requested_amount: requestedIdentity,
      reserved_amount: requested.toFixed(2),
      currency: args.currency,
      baseline_refunded_amount: baseline.toFixed(2),
    };
    const expiresAt = new Date();
    expiresAt.setUTCFullYear(expiresAt.getUTCFullYear() + RESERVATION_YEARS);
    await tx.idempotency_keys.create({
      data: {
        key,
        tenant_id: args.tenantId,
        method: 'POST',
        path,
        response: record as unknown as Prisma.InputJsonValue,
        expires_at: expiresAt,
      },
    });
    return { key, tenantId: args.tenantId, record };
  });
}

export async function persistStripeRefundOperationResult(
  prisma: PrismaService,
  reservationState: StripeRefundReservation,
  result: RefundResult,
): Promise<void> {
  const updated = await prisma.idempotency_keys.updateMany({
    where: {
      key: reservationState.key,
      tenant_id: reservationState.tenantId,
    },
    data: {
      response: {
        ...reservationState.record,
        provider_result: result,
      },
      status_code: 200,
    },
  });
  if (updated.count !== 1) {
    throw new Error('Stripe refund result reservation could not be updated');
  }
}

export function ambiguousStripeRefund(operationId: string): RefundResult {
  return {
    success: false,
    refund_id: `refund_operation_${operationId}`,
    status: 'pending',
    failure_reason:
      'Provider outcome is pending confirmation; retry this operation',
  };
}
