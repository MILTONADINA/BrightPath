import { BadRequestException, NotFoundException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { PrismaService } from '../prisma/prisma.service';
import { claimPendingRefund } from './refund-claim';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { refundOrganizationWhere } from './finance-organization-scope.helper';
import { lockRefundRow } from './refund-row-lock.helper';
import { assertRefundRelationIdentity } from './refund-relation-identity.helper';
import { assertRefundApprovalCurrent } from './refund-approval-headroom.helper';

/** Lock, prove, decide, and re-read one pending refund in one transaction. */
export async function decidePendingRefund(
  prisma: PrismaService,
  args: {
    id: string;
    tenantId: string;
    approverId: string;
    status: 'approved' | 'rejected';
    reason?: string;
    actorScope?: ActorOrganizationScope;
  },
) {
  return prisma.$transaction(async (tx) => {
    await lockRefundRow(tx, args.id, args.tenantId, args.actorScope);
    const refund = await tx.refunds.findFirst({
      where: {
        id: args.id,
        tenant_id: args.tenantId,
        deleted_at: null,
        ...refundOrganizationWhere(args.actorScope, args.tenantId),
      },
      include: { payments: { select: { student_id: true } } },
    });
    if (!refund) throw new NotFoundException('Refund not found');
    assertRefundRelationIdentity(refund);
    if (refund.status !== 'pending') {
      throw new BadRequestException(
        `Cannot ${args.status === 'approved' ? 'approve' : 'reject'} refund with status '${refund.status}'. Only pending refunds can be ${args.status}.`,
      );
    }
    // FR-027: separation of duties. The requester may withdraw (reject) but
    // never approve their own refund.
    if (args.status === 'approved' && refund.requested_by === args.approverId) {
      throw new DomainException(
        ErrorCode.FINANCE_SEPARATION_OF_DUTIES,
        'The requester of this refund cannot also approve it',
      );
    }
    // FR-027: a stale approval is refused. The refundable headroom and the
    // source are re-read under the refund and payment row locks.
    if (args.status === 'approved') {
      await assertRefundApprovalCurrent(tx, {
        tenantId: args.tenantId,
        refund,
      });
    }
    const data: Prisma.refundsUncheckedUpdateManyInput = {
      status: args.status,
      approved_by: args.approverId,
      updated_at: new Date(),
      ...(args.status === 'rejected'
        ? {
            reason: args.reason
              ? `${refund.reason} | Rejection: ${args.reason}`
              : refund.reason,
          }
        : {}),
    };
    const updated = await claimPendingRefund(
      tx,
      args.id,
      args.tenantId,
      data,
      args.actorScope,
    );
    // Decision audit on the same transaction client (INV-MONEY-018): the
    // approve/reject decision and its audit row commit or roll back together.
    await tx.audit_logs.create({
      data: {
        tenant_id: args.tenantId,
        user_id: args.approverId,
        action: 'UPDATE',
        resource_type: 'Refund',
        resource_id: args.id,
        // FR-004: opaque decision only; the free-text rejection reason stays
        // on the refund row and never enters the audit fact.
        changes: {
          action: args.status === 'approved' ? 'approve' : 'reject',
          previousStatus: 'pending',
        },
        status: 'success',
      },
    });
    return updated;
  });
}
