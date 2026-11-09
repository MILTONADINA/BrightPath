import { BadRequestException, NotFoundException } from '@nestjs/common';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { PrismaService } from '../prisma/prisma.service';
import { refundOrganizationWhere } from './finance-organization-scope.helper';
import {
  fixedMoneyFromMinorUnits,
  minorUnitsFromMoney,
} from './exact-decimal.helper';
import { reverseRefundAcrossAllocations } from './refund-allocation-reversal.helper';
import { isProviderRefundMethod } from './refund-method.helper';
import {
  lockRefundPayment,
  mintCreditNote,
  recordManualRefundOnPayment,
} from './refund-payment-state.helper';
import { lockRefundRow } from './refund-row-lock.helper';
import { assertRefundRelationIdentity } from './refund-relation-identity.helper';
import { lockAndAssertPaymentRelations } from './finance-exact-relation-guard.helper';

/**
 * Process a manual refund as one organization-scoped accounting transaction.
 * The processed-refund audit row is written on the same transaction client, so
 * the money change and its audit row commit or roll back together.
 */
export async function processManualRefund(
  prisma: PrismaService,
  id: string,
  tenantId: string,
  processedBy: string,
  actorScope?: ActorOrganizationScope,
) {
  return prisma.$transaction(async (tx) => {
    await lockRefundRow(tx, id, tenantId, actorScope);
    const refund = await tx.refunds.findFirst({
      where: {
        id,
        tenant_id: tenantId,
        deleted_at: null,
        ...refundOrganizationWhere(actorScope, tenantId),
      },
      include: { payments: true },
    });
    if (!refund) throw new NotFoundException('Refund not found');
    assertRefundRelationIdentity(refund);
    if (refund.status !== 'approved') {
      throw new BadRequestException(
        `Cannot process refund with status '${refund.status}'. Only approved refunds can be processed.`,
      );
    }
    if (isProviderRefundMethod(refund.refund_method)) {
      throw new BadRequestException(
        'Provider-backed refunds cannot be marked processed by the manual accounting workflow',
      );
    }
    const payment = await lockRefundPayment(tx, tenantId, refund.payment_id);

    const claimed = await tx.refunds.updateMany({
      where: {
        id,
        tenant_id: tenantId,
        status: 'approved',
        deleted_at: null,
        ...refundOrganizationWhere(actorScope, tenantId),
      },
      data: {
        status: 'processed',
        processed_date: new Date(),
        updated_at: new Date(),
      },
    });
    if (claimed.count === 0) {
      throw new BadRequestException(
        'Refund was already processed by a concurrent request',
      );
    }
    const updated = await tx.refunds.findFirst({
      where: {
        id,
        tenant_id: tenantId,
        ...refundOrganizationWhere(actorScope, tenantId),
      },
    });

    const refundMinorUnits = minorUnitsFromMoney(refund.amount);
    if (refundMinorUnits === null || refundMinorUnits <= 0n) {
      throw new BadRequestException('Refund amount must be exact and positive');
    }
    const refundAmount = fixedMoneyFromMinorUnits(refundMinorUnits);
    await mintCreditNote(tx, tenantId, refund, refundAmount, processedBy);
    const invoiceBalanceReversed = await reverseRefundAcrossAllocations(
      tx,
      tenantId,
      payment,
      refundAmount,
      refund.id,
    );
    if (!invoiceBalanceReversed) {
      throw new BadRequestException(
        'Refund could not be reversed against the original invoice(s); the payment may already be reversed or its allocations are inconsistent. No refund was recorded.',
      );
    }
    const paymentRefundState = await recordManualRefundOnPayment(
      tx,
      tenantId,
      payment,
    );
    await lockAndAssertPaymentRelations(tx, {
      tenantId,
      paymentId: payment.id,
      context: 'Manual refund final state',
    });

    await tx.audit_logs.create({
      data: {
        tenant_id: tenantId,
        user_id: processedBy,
        action: 'UPDATE',
        resource_type: 'Refund',
        resource_id: id,
        changes: {
          action: 'process',
          previousStatus: 'approved',
          amount: refundAmount,
          paymentId: refund.payment_id,
          invoiceBalanceReversed,
          cumulativeRefunded: paymentRefundState.cumulativeAmount,
          fullyRefunded: paymentRefundState.fullyRefunded,
        },
        status: 'success',
      },
    });
    return updated;
  });
}
