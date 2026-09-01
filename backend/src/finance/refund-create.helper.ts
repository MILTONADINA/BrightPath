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

/** Create one manual refund request under the payment's row lock. */
export async function createManualRefundRequest(
  prisma: PrismaService,
  tenantId: string,
  requestedBy: string,
  dto: CreateRefundDto | CreateFullRefundDto,
  actorScope?: ActorOrganizationScope,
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
      .minus(activeDisputed);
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
          `Payment: ${paymentAmount.toFixed(2)}, already reversed: ${totalRefunded.plus(providerRefunded).plus(activeDisputed).toFixed(2)}`,
      );
    }

    // A short-window idempotency backstop for a double-click/replayed submit.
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

    return tx.refunds.create({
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
  });
}
