import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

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
): Promise<void> {
  const locked = await tx.$queryRaw<{ id: string }[]>`
    SELECT id FROM refunds
    WHERE id = ${id}::uuid
      AND tenant_id = ${tenantId}::uuid
    FOR UPDATE`;
  if (!locked.length) throw new NotFoundException('Refund not found');
}

/** Guard and tombstone under the same row lock used by refund processing. */
export async function softDeleteRefund(
  prisma: PrismaService,
  id: string,
  tenantId: string,
) {
  return prisma.$transaction(async (tx) => {
    await lockRefundRow(tx, id, tenantId);
    const refund = await tx.refunds.findFirst({
      where: { id, tenant_id: tenantId, deleted_at: null },
    });
    if (!refund) throw new NotFoundException('Refund not found');
    if (refund.status === 'processed') {
      throw new BadRequestException(
        'Cannot delete a processed refund; issue a reversal instead',
      );
    }
    return tx.refunds.update({
      where: { id, tenant_id: tenantId },
      data: { deleted_at: new Date(), updated_at: new Date() },
    });
  });
}
