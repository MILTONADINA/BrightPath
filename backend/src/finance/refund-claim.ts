import { ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { refundOrganizationWhere } from './finance-organization-scope.helper';

/**
 * Atomic compare-and-set for a pending refund decision (approve/reject).
 *
 * The caller has already loaded the row (404 + descriptive 400 fast-path); this
 * is the TOCTOU-safe write: flip pending -> `data.status` ONLY if the row is
 * still pending. A concurrent decision makes count===0 -> 409 (no double-decide).
 * Returns the freshly re-read row.
 */
export async function claimPendingRefund(
  prisma: Prisma.TransactionClient,
  id: string,
  tenantId: string,
  // Unchecked variant: allows setting the scalar FK approved_by (the relation's
  // backing column) directly in updateMany — the checked MutationInput omits it.
  data: Prisma.refundsUncheckedUpdateManyInput,
  actorScope?: ActorOrganizationScope,
) {
  const claimed = await prisma.refunds.updateMany({
    where: {
      id,
      tenant_id: tenantId,
      status: 'pending',
      deleted_at: null,
      ...refundOrganizationWhere(actorScope, tenantId),
    },
    data,
  });
  if (claimed.count === 0) {
    throw new ConflictException(
      'Refund was already decided by a concurrent request',
    );
  }
  return prisma.refunds.findFirst({
    where: {
      id,
      tenant_id: tenantId,
      deleted_at: null,
      ...refundOrganizationWhere(actorScope, tenantId),
    },
  });
}
