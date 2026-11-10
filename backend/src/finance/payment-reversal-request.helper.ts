import { ConflictException, NotFoundException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { PrismaService } from '../prisma/prisma.service';
import { lockAndAssertPaymentRelations } from './finance-exact-relation-guard.helper';
import { paymentOrganizationWhere } from './finance-organization-scope.helper';
import {
  assertNoAllocationLedger,
  assertNoLiveRefunds,
  paymentReversalDigest,
  planManualReversal,
} from './payment-reversal-core.helper';
import {
  hasScopedLiveReversal,
  scopedReversalIdByKey,
} from './payment-reversal-scope.helper';

export interface RequestPaymentReversalArgs {
  tenantId: string;
  paymentId: string;
  reason: string;
  idempotencyKey: string;
  requestedBy: string;
  actorScope?: ActorOrganizationScope;
}

/**
 * Record one reversal request for a manual payment as a new append-only row.
 * The original payment row is only read. Runs under the payment lock, so two
 * concurrent requests serialize and the second sees the first.
 */
export async function requestPaymentReversal(
  prisma: PrismaService,
  args: RequestPaymentReversalArgs,
) {
  const { tenantId, actorScope } = args;
  // SCOPE-1: one canonical (lowercase) payment id for the lookup, the replay
  // comparison and the stored row, so an uppercase path id replays the same key.
  const paymentId = args.paymentId.toLowerCase();
  return prisma.$transaction(async (tx) => {
    await lockAndAssertPaymentRelations(tx, {
      tenantId,
      paymentId,
      context: 'Payment reversal request',
      actorScope,
    });
    const payment = await tx.payments.findFirst({
      where: {
        id: paymentId,
        tenant_id: tenantId,
        deleted_at: null,
        ...paymentOrganizationWhere(actorScope, tenantId),
      },
    });
    if (!payment) throw new NotFoundException('Payment not found');

    const digest = paymentReversalDigest(paymentId, args.reason);
    const existingId = await scopedReversalIdByKey(
      tx,
      tenantId,
      args.idempotencyKey,
      actorScope,
    );
    const existing = existingId
      ? await tx.payment_reversals.findFirst({
          where: { id: existingId, tenant_id: tenantId },
        })
      : null;
    if (existing) {
      if (
        existing.payment_id === paymentId &&
        existing.request_digest === digest
      ) {
        return { row: existing, replayed: true };
      }
      throw new ConflictException(
        'Idempotency key was already used for a different payment reversal',
      );
    }

    const live = await hasScopedLiveReversal(
      tx,
      tenantId,
      paymentId,
      actorScope,
    );
    if (live) {
      throw new ConflictException(
        'Payment already has a live reversal request or applied reversal',
      );
    }

    const plan = planManualReversal(payment);
    await assertNoAllocationLedger(tx, tenantId, paymentId);
    await assertNoLiveRefunds(tx, tenantId, paymentId);

    const row = await tx.payment_reversals.create({
      data: {
        tenant_id: tenantId,
        organization_id: payment.organization_id,
        payment_id: paymentId,
        student_id: payment.student_id,
        amount: plan.amount,
        currency: plan.currency,
        payment_method: plan.paymentMethod,
        reason: args.reason,
        status: 'requested',
        idempotency_key: args.idempotencyKey,
        request_digest: digest,
        requested_by: args.requestedBy,
      } satisfies Prisma.payment_reversalsUncheckedCreateInput,
    });
    // Request audit on the same transaction client (INV-MONEY-018): the
    // reversal request and its audit row commit or roll back together.
    await tx.audit_logs.create({
      data: {
        tenant_id: tenantId,
        user_id: args.requestedBy,
        action: 'CREATE',
        resource_type: 'PaymentReversal',
        resource_id: row.id,
        changes: { status: 'requested', amount: String(row.amount) },
        status: 'success',
      },
    });
    return { row, replayed: false };
  });
}
