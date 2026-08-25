import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import {
  paymentOrganizationSql,
  refundOrganizationWhere,
} from './finance-organization-scope.helper';

type Tx = Prisma.TransactionClient;

/**
 * Serialize every terminal mutation of one refund row. The backend database
 * role bypasses RLS, so both the physical lock and all following reads retain
 * the explicit tenant predicate.
 */
export async function lockRefundRow(
  tx: Tx,
  id: string,
  tenantId: string,
  actorScope?: ActorOrganizationScope,
): Promise<void> {
  const locked = await tx.$queryRaw<{ id: string }[]>`
    SELECT r.id FROM refunds r
    JOIN payments p ON p.id = r.payment_id AND p.tenant_id = r.tenant_id
    WHERE r.id = ${id}::uuid
      AND r.tenant_id = ${tenantId}::uuid
      ${paymentOrganizationSql(actorScope)}
    FOR UPDATE OF r`;
  if (!locked.length) throw new NotFoundException('Refund not found');
}

/** Guard and tombstone under the same row lock used by refund processing. */
export async function softDeleteRefund(
  prisma: PrismaService,
  id: string,
  tenantId: string,
  actorScope?: ActorOrganizationScope,
) {
  return prisma.$transaction(async (tx) => {
    await lockRefundRow(tx, id, tenantId, actorScope);
    const refund = await tx.refunds.findFirst({
      where: {
        id,
        tenant_id: tenantId,
        deleted_at: null,
        ...refundOrganizationWhere(actorScope),
      },
    });
    if (!refund) throw new NotFoundException('Refund not found');
    if (refund.status === 'processed') {
      throw new BadRequestException(
        'Cannot delete a processed refund; issue a reversal instead',
      );
    }
    await tx.refunds.updateMany({
      where: {
        id,
        tenant_id: tenantId,
        deleted_at: null,
        ...refundOrganizationWhere(actorScope),
      },
      data: { deleted_at: new Date(), updated_at: new Date() },
    });
    return tx.refunds.findFirst({
      where: {
        id,
        tenant_id: tenantId,
        ...refundOrganizationWhere(actorScope),
      },
    });
  });
}
