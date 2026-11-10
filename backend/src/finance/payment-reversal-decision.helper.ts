import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { PrismaService } from '../prisma/prisma.service';
import {
  lockAndAssertInvoiceRelations,
  lockAndAssertPaymentRelations,
} from './finance-exact-relation-guard.helper';
import { paymentOrganizationWhere } from './finance-organization-scope.helper';
import { DEFAULT_CURRENCY } from './currency-default';
import { reverseLockedInvoiceCreditForRefund } from './refund-invoice-reversal.helper';
import {
  assertNoAllocationLedger,
  assertNoLiveRefunds,
  lockReversalRow,
  planManualReversal,
  type ReversalPlan,
} from './payment-reversal-core.helper';

export interface DecidePaymentReversalArgs {
  tenantId: string;
  id: string;
  deciderId: string;
  decision: 'applied' | 'rejected';
  note: string | null;
  actorScope?: ActorOrganizationScope;
}

/**
 * Approve (apply) or reject one requested reversal. The decider must differ from
 * the preparer (LB-07 / OWNER-GRANT-001). Approval re-proves the payment under
 * its lock and undoes the invoice credit in the same transaction, so the
 * invoice balance and the reversal row commit together or not at all.
 */
export async function decidePaymentReversal(
  prisma: PrismaService,
  args: DecidePaymentReversalArgs,
) {
  const { tenantId, actorScope } = args;
  return prisma.$transaction(async (tx) => {
    await lockReversalRow(tx, args.id, tenantId, actorScope);
    const reversal = await tx.payment_reversals.findFirst({
      where: { id: args.id, tenant_id: tenantId },
    });
    if (!reversal) throw new NotFoundException('Payment reversal not found');

    if (reversal.requested_by === args.deciderId) {
      throw new ForbiddenException(
        'The decider of a payment reversal must differ from its preparer',
      );
    }
    if (reversal.status !== 'requested') {
      if (
        reversal.status === args.decision &&
        reversal.decided_by === args.deciderId
      ) {
        return { row: reversal, replayed: true };
      }
      throw new ConflictException(
        `Cannot decide payment reversal with status '${reversal.status}'`,
      );
    }

    let plan: ReversalPlan | null = null;
    if (args.decision === 'applied') {
      await lockAndAssertPaymentRelations(tx, {
        tenantId,
        paymentId: reversal.payment_id,
        context: 'Payment reversal decision',
        actorScope,
      });
      const payment = await tx.payments.findFirst({
        where: {
          id: reversal.payment_id,
          tenant_id: tenantId,
          deleted_at: null,
          ...paymentOrganizationWhere(actorScope, tenantId),
        },
      });
      if (!payment) throw new NotFoundException('Payment not found');
      plan = planManualReversal(payment);
      if (!new Prisma.Decimal(reversal.amount).equals(plan.amount)) {
        throw new ConflictException(
          'Payment amount changed since the reversal was requested',
        );
      }
      await assertNoAllocationLedger(tx, tenantId, reversal.payment_id);
      await assertNoLiveRefunds(tx, tenantId, reversal.payment_id);
    }

    const now = new Date();
    const claimed = await tx.payment_reversals.updateMany({
      where: { id: args.id, tenant_id: tenantId, status: 'requested' },
      data: {
        status: args.decision,
        decided_by: args.deciderId,
        decided_at: now,
        decision_note: args.note,
        updated_at: now,
      },
    });
    if (claimed.count !== 1) {
      throw new ConflictException('Payment reversal was decided concurrently');
    }

    if (args.decision === 'applied' && plan) {
      // Same primitive the refund path uses: a conditional decrement that cannot
      // drive amount_paid below zero, then the status and balance recompute.
      await lockAndAssertInvoiceRelations(tx, {
        tenantId,
        invoiceId: plan.invoiceId,
        context: 'Payment reversal invoice',
        actorScope,
      });
      // The invoice paid total is held in the invoice's currency; a reversal
      // must never debit a total in another currency.
      const invoice = await tx.invoices.findFirst({
        where: { id: plan.invoiceId, tenant_id: tenantId, deleted_at: null },
        select: { currency: true },
      });
      if (!invoice) throw new NotFoundException('Invoice not found');
      if (
        (invoice.currency ?? DEFAULT_CURRENCY).toUpperCase() !== plan.currency
      ) {
        throw new ConflictException(
          'Payment currency does not match the invoice currency; no reversal was applied',
        );
      }
      const reversed = await reverseLockedInvoiceCreditForRefund(
        tx,
        tenantId,
        plan.invoiceId,
        plan.amount,
      );
      if (!reversed) {
        throw new ConflictException(
          'Invoice paid total is below the amount to reverse; no reversal was applied',
        );
      }
      await tx.payment_reversal_allocations.create({
        data: {
          tenant_id: tenantId,
          reversal_id: args.id,
          invoice_id: plan.invoiceId,
          amount: plan.amount,
        },
      });
    }

    // Decision audit inside the same transaction as the claim and any invoice
    // reversal: the decision, its money effect and its audit row commit or roll
    // back together. Replays return early above and never reach this write.
    await tx.audit_logs.create({
      data: {
        tenant_id: tenantId,
        user_id: args.deciderId,
        action: 'UPDATE',
        resource_type: 'PaymentReversal',
        resource_id: args.id,
        changes: { action: args.decision, previousStatus: 'requested' },
        status: 'success',
      },
    });

    const row = await tx.payment_reversals.findFirst({
      where: { id: args.id, tenant_id: tenantId },
    });
    return { row, replayed: false };
  });
}
