import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { PrismaService } from '../prisma/prisma.service';
import type { CreateRefundDto } from './dto/create-refund.dto';
import {
  paymentOrganizationSql,
  paymentOrganizationWhere,
} from './finance-organization-scope.helper';
import { isProviderRefundMethod } from './refund-method.helper';
import { readStripeRefundedAmount } from './refund-payment-state.helper';

/** Create one manual refund request under the payment's row lock. */
export async function createManualRefundRequest(
  prisma: PrismaService,
  tenantId: string,
  requestedBy: string,
  dto: CreateRefundDto,
  actorScope?: ActorOrganizationScope,
) {
  return prisma.$transaction(async (tx) => {
    // Serializes sum-existing-refunds -> guard -> create for this payment.
    const locked = await tx.$queryRaw<{ id: string }[]>`
      SELECT p.id FROM payments p
      WHERE p.id = ${dto.payment_id}::uuid
        AND p.tenant_id = ${tenantId}::uuid
        AND p.deleted_at IS NULL
        ${paymentOrganizationSql(actorScope)}
      FOR UPDATE`;
    if (!locked.length) throw new NotFoundException('Payment not found');

    const payment = await tx.payments.findFirst({
      where: {
        id: dto.payment_id,
        tenant_id: tenantId,
        deleted_at: null,
        ...paymentOrganizationWhere(actorScope),
      },
    });
    if (!payment) throw new NotFoundException('Payment not found');

    if (payment.status !== 'completed' && payment.status !== 'paid') {
      throw new BadRequestException(
        `Cannot refund a payment with status '${payment.status}'; only completed/paid payments are refundable`,
      );
    }

    const refundMethod = dto.refund_method ?? payment.payment_method;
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
    const stripeRefunded = new Prisma.Decimal(
      readStripeRefundedAmount(payment.metadata),
    );
    const remaining = paymentAmount.minus(totalRefunded).minus(stripeRefunded);
    if (new Prisma.Decimal(dto.amount).greaterThan(remaining)) {
      throw new BadRequestException(
        `Refund amount (${dto.amount}) exceeds remaining refundable amount (${remaining.toFixed(2)}). ` +
          `Payment: ${paymentAmount.toFixed(2)}, already refunded: ${totalRefunded.plus(stripeRefunded).toFixed(2)}`,
      );
    }

    // A short-window idempotency backstop for a double-click/replayed submit.
    const duplicate = await tx.refunds.findFirst({
      where: {
        tenant_id: tenantId,
        payment_id: dto.payment_id,
        amount: dto.amount,
        status: { in: ['pending', 'approved'] },
        deleted_at: null,
        created_at: { gte: new Date(Date.now() - 45_000) },
      },
    });
    if (duplicate) return duplicate;

    return tx.refunds.create({
      data: {
        tenant_id: tenantId,
        payment_id: dto.payment_id,
        student_id: payment.student_id,
        amount: dto.amount,
        currency: payment.currency ?? 'KES',
        reason: dto.reason,
        refund_method: refundMethod,
        status: 'pending',
        requested_by: requestedBy,
      },
    });
  });
}
