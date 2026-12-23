import {
  BadRequestException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import type { RefundResult } from './stripe-refund-provider.helper';
import {
  fixedMoneyFromMinorUnits,
  minorUnitsFromMoney,
} from './exact-decimal.helper';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { lockAndAssertPaymentRelations } from './finance-exact-relation-guard.helper';
import { readStripeReversalHeadroom } from './stripe-reversal-headroom.helper';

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

const UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const MONEY = /^(0|[1-9][0-9]*)\.[0-9]{2}$/;
const STRIPE_REFUND_ID = /^re_[A-Za-z0-9_]+$/;
const STRIPE_INTENT_ID = /^pi_[A-Za-z0-9_]+$/;
const RESERVATION_KEYS = [
  '__stripeRefundReservation',
  'baseline_refunded_amount',
  'currency',
  'operation_id',
  'payment_id',
  'payment_intent_id',
  'requested_amount',
  'reserved_amount',
] as const;

function exactProviderResult(value: unknown): RefundResult | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const row = value as Record<string, unknown>;
  const keys = Object.keys(row).sort();
  const expected = [
    'refund_id',
    'status',
    'success',
    ...(row.failure_reason === undefined ? [] : ['failure_reason']),
  ].sort();
  if (
    keys.length !== expected.length ||
    keys.some((key, index) => key !== expected[index]) ||
    typeof row.success !== 'boolean' ||
    typeof row.refund_id !== 'string' ||
    !['pending', 'completed', 'failed'].includes(String(row.status)) ||
    (row.failure_reason !== undefined &&
      (typeof row.failure_reason !== 'string' ||
        row.failure_reason.length === 0 ||
        row.failure_reason.length > 1_000))
  ) {
    return null;
  }
  if (
    row.status === 'completed' &&
    (row.success !== true ||
      !STRIPE_REFUND_ID.test(row.refund_id) ||
      row.failure_reason !== undefined)
  ) {
    return null;
  }
  if (
    row.status === 'failed' &&
    (row.success !== false || !STRIPE_REFUND_ID.test(row.refund_id))
  ) {
    return null;
  }
  if (
    row.status === 'pending' &&
    !(
      STRIPE_REFUND_ID.test(row.refund_id) ||
      (row.success === false &&
        row.refund_id === '' &&
        typeof row.failure_reason === 'string')
    )
  ) {
    return null;
  }
  return row as unknown as RefundResult;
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
  const keys = Object.keys(row).sort();
  const expectedKeys = [
    ...RESERVATION_KEYS,
    ...(row.provider_result === undefined ? [] : ['provider_result']),
  ].sort();
  const reservedMinor = minorUnitsFromMoney(row.reserved_amount);
  const baselineMinor = minorUnitsFromMoney(row.baseline_refunded_amount);
  const requestedMinor =
    row.requested_amount === 'full'
      ? 1n
      : minorUnitsFromMoney(row.requested_amount);
  return row.__stripeRefundReservation === true &&
    keys.length === expectedKeys.length &&
    keys.every((key, index) => key === expectedKeys[index]) &&
    typeof row.operation_id === 'string' &&
    UUID.test(row.operation_id) &&
    typeof row.payment_id === 'string' &&
    UUID.test(row.payment_id) &&
    typeof row.payment_intent_id === 'string' &&
    STRIPE_INTENT_ID.test(row.payment_intent_id) &&
    typeof row.requested_amount === 'string' &&
    (row.requested_amount === 'full' || MONEY.test(row.requested_amount)) &&
    typeof row.reserved_amount === 'string' &&
    MONEY.test(row.reserved_amount) &&
    typeof row.currency === 'string' &&
    /^[A-Z]{3}$/.test(row.currency) &&
    typeof row.baseline_refunded_amount === 'string' &&
    MONEY.test(row.baseline_refunded_amount) &&
    reservedMinor !== null &&
    reservedMinor > 0n &&
    baselineMinor !== null &&
    baselineMinor >= 0n &&
    requestedMinor !== null &&
    requestedMinor > 0n &&
    (row.requested_amount === 'full' || requestedMinor === reservedMinor) &&
    (row.provider_result === undefined ||
      exactProviderResult(row.provider_result) !== null)
    ? ({
        ...row,
        ...(row.provider_result === undefined
          ? {}
          : { provider_result: exactProviderResult(row.provider_result)! }),
      } as ReservationRecord)
    : null;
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
    actorScope?: ActorOrganizationScope;
  },
): Promise<StripeRefundReservation> {
  const key = `finance:stripe-refund:${args.tenantId}:${args.paymentId}:${args.operationId}`;
  const path = `/finance/stripe-refund/${args.paymentId}`;
  return prisma.$transaction(async (tx) => {
    await lockAndAssertPaymentRelations(tx, {
      tenantId: args.tenantId,
      paymentId: args.paymentId,
      context: 'Stripe refund reservation payment',
      actorScope: args.actorScope,
    });

    const payment = await tx.payments.findFirst({
      where: {
        id: args.paymentId,
        tenant_id: args.tenantId,
        deleted_at: null,
        status: { in: ['completed', 'paid'] },
        payment_method: 'stripe',
      },
      select: { amount: true, payment_reference: true, metadata: true },
    });
    if (!payment || payment.payment_reference !== args.paymentIntentId) {
      throw new BadRequestException('Stripe refund payment changed');
    }

    const prior = await tx.idempotency_keys.findUnique({
      where: { key, tenant_id: args.tenantId },
    });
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
        // The durable reservation is written before the provider POST. If a
        // prior attempt has no recorded result, it may have reached Stripe and
        // lost the response. Never POST that logical operation again; require
        // reconciliation of the stable provider idempotency key instead.
        replayResult:
          record.provider_result ?? ambiguousStripeRefund(args.operationId),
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
    const parsedRecords = rows.map((row) => reservation(row.response));
    if (parsedRecords.some((row) => row === null)) {
      throw new BadRequestException(
        'Stripe refund reservation history is not canonical',
      );
    }
    const records = parsedRecords as ReservationRecord[];
    const operationIds = new Set<string>();
    for (const record of records) {
      if (
        record.payment_id !== args.paymentId ||
        record.payment_intent_id !== args.paymentIntentId ||
        record.currency !== args.currency ||
        operationIds.has(record.operation_id)
      ) {
        throw new BadRequestException(
          'Stripe refund reservation history is not canonical',
        );
      }
      operationIds.add(record.operation_id);
    }
    const reversal = await readStripeReversalHeadroom(tx, {
      tenantId: args.tenantId,
      paymentId: args.paymentId,
      metadata: payment.metadata,
    });
    const manualAggregate = await tx.refunds.aggregate({
      _sum: { amount: true },
      where: {
        tenant_id: args.tenantId,
        payment_id: args.paymentId,
        status: { not: 'rejected' },
        deleted_at: null,
      },
    });
    const aggregateManualMinor = minorUnitsFromMoney(
      manualAggregate._sum.amount ?? '0.00',
    );
    if (
      aggregateManualMinor === null ||
      aggregateManualMinor < reversal.manualMinor
    ) {
      throw new BadRequestException('Stripe refund history is not canonical');
    }
    const providerRefunded = new Prisma.Decimal(
      fixedMoneyFromMinorUnits(reversal.providerRefundedMinor),
    );
    const manualReversed = new Prisma.Decimal(
      fixedMoneyFromMinorUnits(aggregateManualMinor),
    );
    const activeDisputed = new Prisma.Decimal(
      fixedMoneyFromMinorUnits(reversal.activeDisputedMinor),
    );
    const baseline = records.length
      ? new Prisma.Decimal(records[0].baseline_refunded_amount)
      : providerRefunded;
    if (
      records.some(
        (row) =>
          !new Prisma.Decimal(row.baseline_refunded_amount).equals(baseline),
      ) ||
      (records.length > 0 && !providerRefunded.equals(baseline))
    ) {
      // The aggregate provider refund amount does not identify which refund
      // advanced it. It may include a local reservation, an external refund,
      // or both. Do not use max()/clamping to guess and reopen capture.
      throw new ServiceUnavailableException(
        'Stripe refund headroom requires identity-level reconciliation',
      );
    }
    const reserved = records
      .filter((row) => row.provider_result?.status !== 'failed')
      .reduce(
        (sum, row) => sum.plus(row.reserved_amount),
        new Prisma.Decimal(0),
      );
    const providerAndReservations = baseline.plus(reserved);
    const captured = new Prisma.Decimal(payment.amount ?? 0);
    const remaining = captured
      .minus(manualReversed)
      .minus(activeDisputed)
      .minus(providerAndReservations);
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
  const exactResult = exactProviderResult(result);
  if (!exactResult) {
    throw new Error('Stripe refund result is not canonical');
  }
  const updated = await prisma.idempotency_keys.updateMany({
    where: {
      key: reservationState.key,
      tenant_id: reservationState.tenantId,
    },
    data: {
      response: {
        ...reservationState.record,
        provider_result: exactResult,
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
