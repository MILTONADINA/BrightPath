import { BadRequestException, NotFoundException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { PrismaService } from '../prisma/prisma.service';
import { claimPendingRefund } from './refund-claim';
import { refundOrganizationWhere } from './finance-organization-scope.helper';
import { lockRefundRow } from './refund-row-lock.helper';
import { assertRefundRelationIdentity } from './refund-relation-identity.helper';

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
    return claimPendingRefund(
      tx,
      args.id,
      args.tenantId,
      data,
      args.actorScope,
    );
  });
}
