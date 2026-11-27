import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import {
  organizationScopeSql,
  refundOrganizationWhere,
} from './finance-organization-scope.helper';
import {
  lockAndAssertPaymentRelations,
  lockFinanceTenantWriter,
} from './finance-exact-relation-guard.helper';
import { assertRefundCohortRelationIntegrity } from './refund-relation-identity.helper';
import { financeRelationIntegrityFailure } from './finance-relation-integrity-preflight.helper';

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
  await lockFinanceTenantWriter(tx, tenantId);
  const locked = await tx.$queryRaw<Array<{ id: string; payment_id: string }>>(
    Prisma.sql`
    SELECT r.id, r.payment_id FROM refunds r
    WHERE r.id = ${id}::uuid
      AND r.tenant_id = ${tenantId}::uuid
      AND r.deleted_at IS NULL
      ${organizationScopeSql(Prisma.sql`r.student_id`, actorScope)}
    FOR UPDATE OF r`,
  );
  if (locked.length !== 1) throw new NotFoundException('Refund not found');

  try {
    // Actor scope was already established from the refund's own student above.
    // Prove the tenant payment without actor filtering so a mismatched payment
    // student is classified as relation poison rather than erased as NotFound.
    await lockAndAssertPaymentRelations(tx, {
      tenantId,
      paymentId: locked[0].payment_id,
      context: 'Refund payment',
    });
  } catch (error) {
    if (error instanceof NotFoundException) {
      financeRelationIntegrityFailure('Refund');
    }
    throw error;
  }
  await assertRefundCohortRelationIntegrity(
    tx,
    tenantId,
    undefined,
    actorScope,
    id,
  );
}

/** Guard and tombstone under the same row lock used by refund processing. */
export async function softDeleteRefund(
  prisma: PrismaService,
  id: string,
  tenantId: string,
  deletedBy: string,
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
        ...refundOrganizationWhere(actorScope, tenantId),
      },
      data: { deleted_at: new Date(), updated_at: new Date() },
    });
    // Tombstone audit on the same transaction client (INV-MONEY-018): the
    // soft delete changes the refundable headroom, so it must not commit
    // without its audit row.
    await tx.audit_logs.create({
      data: {
        tenant_id: tenantId,
        user_id: deletedBy,
        action: 'DELETE',
        resource_type: 'Refund',
        resource_id: id,
        changes: { action: 'soft_delete' },
        status: 'success',
      },
    });
    return tx.refunds.findFirst({
      where: {
        id,
        tenant_id: tenantId,
        ...refundOrganizationWhere(actorScope, tenantId),
      },
    });
  });
}
