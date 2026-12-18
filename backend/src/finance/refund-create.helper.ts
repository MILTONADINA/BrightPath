import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { PrismaService } from '../prisma/prisma.service';
import type { CreateRefundDto } from './dto/create-refund.dto';
import type { CreateFullRefundDto } from './dto/create-full-refund.dto';
import { paymentOrganizationWhere } from './finance-organization-scope.helper';
import { isProviderRefundMethod } from './refund-method.helper';
import { lockAndAssertPaymentRelations } from './finance-exact-relation-guard.helper';
import {
  fixedMoneyFromMinorUnits,
  minorUnitsFromMoney,
} from './exact-decimal.helper';
import { readStripeReversalHeadroom } from './stripe-reversal-headroom.helper';

const MANUAL_REFUND_RESERVATION_YEARS = 10;
const MANUAL_REFUND_RESERVATION_PATH = '/finance/refunds';

type ManualRefundReservation = {
  __manualRefundReservation: true;
  payment_id: string;
  requested_amount: string;
  reason: string;
  refund_method: string;
  refund_id?: string;
};

function parseManualRefundReservation(
  value: Prisma.JsonValue | null,
): ManualRefundReservation | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const row = value as Partial<ManualRefundReservation>;
  if (
    row.__manualRefundReservation !== true ||
    typeof row.payment_id !== 'string' ||
    typeof row.requested_amount !== 'string' ||
    typeof row.reason !== 'string' ||
    typeof row.refund_method !== 'string' ||
    (row.refund_id !== undefined && typeof row.refund_id !== 'string')
  ) {
    return null;
  }
  return row as ManualRefundReservation;
}

/** Create one manual refund request under the payment's row lock. */
export async function createManualRefundRequest(
  prisma: PrismaService,
  tenantId: string,
  requestedBy: string,
  dto: CreateRefundDto | CreateFullRefundDto,
  actorScope?: ActorOrganizationScope,
  operationKey?: string,
) {
  return prisma.$transaction(async (tx) => {
    // Serializes sum-existing-refunds -> guard -> create for this payment.
    await lockAndAssertPaymentRelations(tx, {
      tenantId,
      paymentId: dto.payment_id,
      context: 'Manual refund payment',
      actorScope,
    });

    const payment = await tx.payments.findFirst({
      where: {
        id: dto.payment_id,
        tenant_id: tenantId,
        deleted_at: null,
        ...paymentOrganizationWhere(actorScope, tenantId),
      },
    });
    if (!payment) throw new NotFoundException('Payment not found');

    if (payment.status !== 'completed' && payment.status !== 'paid') {
      throw new BadRequestException(
        `Cannot refund a payment with status '${payment.status}'; only completed/paid payments are refundable`,
      );
    }

    const refundMethod =
      ('refund_method' in dto ? dto.refund_method : undefined) ??
      payment.payment_method;
    if (isProviderRefundMethod(refundMethod)) {
      throw new BadRequestException(
        'Provider-backed refunds must use the provider-specific refund endpoint so external disbursement is durably coupled to the ledger',
      );
    }

    const requestedIdentity =
      'amount' in dto && dto.amount !== undefined ? String(dto.amount) : 'full';
    if (operationKey) {
      // INV-TENANCY-001: only this tenant's reservation is ever read. A key
      // another tenant holds is refused by the primary key at the insert below.
      const prior = await tx.idempotency_keys.findFirst({
        where: { key: operationKey, tenant_id: tenantId },
      });
      if (prior) {
        const record = parseManualRefundReservation(prior.response);
        if (
          prior.path !== MANUAL_REFUND_RESERVATION_PATH ||
          !record ||
          record.payment_id !== dto.payment_id ||
          record.requested_amount !== requestedIdentity ||
          record.reason !== dto.reason ||
          record.refund_method !== refundMethod ||
          !record.refund_id
        ) {
          throw new ConflictException(
            'Idempotency-Key was already used for another refund request',
          );
        }
        const replay = await tx.refunds.findFirst({
          where: {
            id: record.refund_id,
            tenant_id: tenantId,
            payment_id: dto.payment_id,
            deleted_at: null,
          },
        });
        if (!replay) {
          throw new ConflictException(
            'Refund idempotency record has no durable refund',
          );
        }
        return replay;
      }
    }

    // Aggregate is complete and shares the payment lock/transaction snapshot.
    const refundedAgg = await tx.refunds.aggregate({
      _sum: { amount: true },
      where: {
        payment_id: dto.payment_id,
        tenant_id: tenantId,
        status: { notIn: ['rejected'] },
        deleted_at: null,
      },
    });
    const totalRefunded = new Prisma.Decimal(refundedAgg._sum.amount ?? 0);
    // An applied payment reversal already undid this money on the invoice
    // (payment-reversal-decision.helper). Refunding it again would decrement
    // amount_paid a second time, so applied reversals leave no headroom.
    const reversedAgg = await tx.payment_reversals.aggregate({
      _sum: { amount: true },
      where: {
        payment_id: dto.payment_id,
        tenant_id: tenantId,
        status: 'applied',
      },
    });
    const appliedReversed = new Prisma.Decimal(reversedAgg._sum.amount ?? 0);
    const paymentAmount = new Prisma.Decimal(payment.amount ?? 0);
    let providerRefunded = new Prisma.Decimal(0);
    let activeDisputed = new Prisma.Decimal(0);
    if (payment.payment_method === 'stripe') {
      const reversal = await readStripeReversalHeadroom(tx, {
        tenantId,
        paymentId: payment.id,
        metadata: payment.metadata,
      });
      const requestedManualMinor = minorUnitsFromMoney(totalRefunded);
      if (
        requestedManualMinor === null ||
        requestedManualMinor < reversal.manualMinor
      ) {
        throw new BadRequestException('Stripe refund history is not canonical');
      }
      providerRefunded = new Prisma.Decimal(
        fixedMoneyFromMinorUnits(reversal.providerRefundedMinor),
      );
      activeDisputed = new Prisma.Decimal(
        fixedMoneyFromMinorUnits(reversal.activeDisputedMinor),
      );
    }
    const remaining = paymentAmount
      .minus(totalRefunded)
      .minus(providerRefunded)
      .minus(activeDisputed)
      .minus(appliedReversed);
    // A full-refund request resolves its amount from this same locked,
    // complete reversal cohort. It therefore cannot replay a stale gross
    // payment amount after a prior manual/provider/dispute reversal.
    const refundAmount =
      'amount' in dto && dto.amount !== undefined
        ? dto.amount
        : remaining.toDecimalPlaces(2).toFixed(2);
    const requestedAmount = new Prisma.Decimal(refundAmount);
    if (!requestedAmount.greaterThan(0)) {
      throw new BadRequestException(
        'Payment has no remaining refundable amount',
      );
    }
    if (requestedAmount.greaterThan(remaining)) {
      throw new BadRequestException(
        `Refund amount (${refundAmount}) exceeds remaining refundable amount (${remaining.toFixed(2)}). ` +
          `Payment: ${paymentAmount.toFixed(2)}, already reversed: ${totalRefunded.plus(providerRefunded).plus(activeDisputed).plus(appliedReversed).toFixed(2)}`,
      );
    }

    if (!operationKey) {
      // Preserve the legacy direct-service safety net for callers that do not
      // pass through the HTTP controller. Routed refunds use the durable key
      // below, so distinct operations are no longer conflated by a 45-second
      // amount/reason heuristic.
      const duplicate = await tx.refunds.findFirst({
        where: {
          tenant_id: tenantId,
          payment_id: dto.payment_id,
          amount: refundAmount,
          status: { in: ['pending', 'approved'] },
          deleted_at: null,
          created_at: { gte: new Date(Date.now() - 45_000) },
        },
      });
      if (duplicate) {
        if (
          duplicate.refund_method !== refundMethod ||
          duplicate.reason !== dto.reason
        ) {
          throw new ConflictException(
            'A recent refund request for this payment and amount used different terms',
          );
        }
        return duplicate;
      }
    }

    const reservation = operationKey
      ? ({
          __manualRefundReservation: true,
          payment_id: dto.payment_id,
          requested_amount: requestedIdentity,
          reason: dto.reason,
          refund_method: refundMethod,
        } satisfies ManualRefundReservation)
      : null;
    if (operationKey && reservation) {
      const expiresAt = new Date();
      expiresAt.setUTCFullYear(
        expiresAt.getUTCFullYear() + MANUAL_REFUND_RESERVATION_YEARS,
      );
      await tx.idempotency_keys
        .create({
          data: {
            key: operationKey,
            tenant_id: tenantId,
            method: 'POST',
            path: MANUAL_REFUND_RESERVATION_PATH,
            response: reservation,
            status_code: 102,
            expires_at: expiresAt,
          },
        })
        .catch((error: unknown) => {
          if ((error as { code?: string })?.code !== 'P2002') throw error;
          throw new ConflictException(
            'Idempotency-Key was already used for another refund request',
          );
        });
    }

    const created = await tx.refunds.create({
      data: {
        tenant_id: tenantId,
        payment_id: dto.payment_id,
        student_id: payment.student_id,
        amount: refundAmount,
        currency: payment.currency ?? 'KES',
        reason: dto.reason,
        refund_method: refundMethod,
        status: 'pending',
        requested_by: requestedBy,
      },
    });
    if (operationKey && reservation) {
      const updated = await tx.idempotency_keys.updateMany({
        where: {
          key: operationKey,
          tenant_id: tenantId,
          status_code: 102,
        },
        data: {
          response: {
            ...reservation,
            refund_id: created.id,
          },
          status_code: 201,
        },
      });
      if (updated.count !== 1) {
        throw new ConflictException(
          'Refund idempotency record could not be finalized',
        );
      }
    }
    // Creation audit on the same transaction client (INV-MONEY-018): the new
    // pending refund and its audit row commit or roll back together.
    await tx.audit_logs.create({
      data: {
        tenant_id: tenantId,
        user_id: requestedBy,
        action: 'CREATE',
        resource_type: 'Refund',
        resource_id: created.id,
        changes: {
          action: 'create',
          paymentId: dto.payment_id,
          amount: refundAmount,
          refundMethod: refundMethod,
        },
        status: 'success',
      },
    });
    return created;
  });
}
