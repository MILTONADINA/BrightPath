import { PrismaService } from '../prisma/prisma.service';

/** feature-36 FR-022 (BP-TENANT-RESTRICT-001, LB-06-F10): the two catalogued operator transitions. */
export const TENANT_RESTRICT_OPERATION = 'tenant.restrict';
export const TENANT_RESTRICT_LIFT_OPERATION = 'tenant.restrict.lift';

/**
 * A tenant is restricted at `now` when the highest-version restriction
 * transition whose explicit effective time has passed is a restrict. A lift
 * scheduled before a pending restrict therefore cancels it, and a restrict
 * whose effective time is still in the future changes nothing yet.
 */
export async function isTenantRestrictedAt(
  prisma: Pick<PrismaService, 'tenant_restriction_transitions'>,
  tenantId: string,
  now: Date,
): Promise<boolean> {
  const latest = await prisma.tenant_restriction_transitions.findFirst({
    where: { tenant_id: tenantId, effective_at: { lte: now } },
    orderBy: { version: 'desc' },
    select: { operation: true },
  });
  return latest?.operation === TENANT_RESTRICT_OPERATION;
}
