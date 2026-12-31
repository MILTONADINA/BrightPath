import type { PrismaService } from '../prisma/prisma.service';

/** At most 100 choices per read; one in-force suspension is normal. */
export const SUSPENSION_CHOICE_LIMIT = 100;

/**
 * FR-008b AC1: the suspensions in force on one subscription of one tenant, for
 * the lift control. `lift_allowed` is false for the operator who applied the
 * suspension; the lift itself refuses them again.
 */
export async function inForceSuspensions(
  prisma: PrismaService,
  tenantId: string,
  subscriptionId: string,
  actorUserId: string,
) {
  const rows = await prisma.entitlement_suspensions.findMany({
    where: {
      tenant_id: tenantId,
      subscription_id: subscriptionId,
      state: 'in_force',
    },
    orderBy: [{ effective_at: 'desc' }, { id: 'asc' }],
    take: SUSPENSION_CHOICE_LIMIT + 1,
  });
  return {
    items: rows.slice(0, SUSPENSION_CHOICE_LIMIT).map((row) => ({
      id: row.id,
      entitlement_keys: row.entitlement_keys,
      effective_at: row.effective_at,
      reason: row.reason,
      lift_allowed: row.suspended_by !== actorUserId,
    })),
    pagination: 'STATIC_BOUNDED' as const,
    truncated: rows.length > SUSPENSION_CHOICE_LIMIT,
  };
}
