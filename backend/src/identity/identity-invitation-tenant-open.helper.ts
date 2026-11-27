import type { Prisma } from '@prisma/client';
import { tenantLifecycleFromRow } from '../auth/tenant-active.guard';
import {
  evaluateLifecycleBoundary,
  loadLifecycleBoundaryState,
} from '../tenancy-lifecycle/lifecycle-boundary.helper';

/**
 * Feature 36 FR-022/FR-023 at the effect: a tenant that became restricted,
 * suspended, cancelled or inactive between issue and acceptance takes no new
 * administrator. Read inside the acceptance transaction (TOCTOU), the same
 * lifecycle rule issuance applies.
 */
export async function tenantAcceptsInvitations(
  tx: Pick<
    Prisma.TransactionClient,
    | 'tenants'
    | 'tenant_restrictions'
    | 'entitlement_suspensions'
    | 'tenant_cancellations'
  >,
  tenantId: string,
  now: Date,
): Promise<boolean> {
  const tenant = await tx.tenants.findUnique({
    where: { id: tenantId },
    select: { id: true, status: true, is_active: true },
  });
  const lifecycle = tenantLifecycleFromRow(tenant);
  if (!tenant || lifecycle === null) return false;
  const boundary = await loadLifecycleBoundaryState(tx, tenantId);
  return (
    evaluateLifecycleBoundary(
      { ...boundary, tenantLifecycle: lifecycle },
      {},
      now,
      tenantId,
    ).verdict !== 'deny'
  );
}
