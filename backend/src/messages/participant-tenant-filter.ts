import { PrismaService } from '../prisma/prisma.service';

/**
 * IDOR guard for conversation participants. Given caller-supplied user ids,
 * returns only those whose profile belongs to the caller's tenant. Foreign or
 * non-existent ids are dropped so we never stamp another tenant's user into a
 * conversation marked with the caller's tenant_id. Order of the surviving ids
 * follows the input order.
 */
export async function filterParticipantsToTenant(
  prisma: PrismaService,
  ids: string[],
  tenantId: string,
): Promise<string[]> {
  const unique = [...new Set(ids)];
  if (unique.length === 0) {
    return [];
  }
  const inTenant = await prisma.profiles.findMany({
    where: { id: { in: unique }, tenant_id: tenantId },
    select: { id: true },
    // Bounded by construction: the `in` set is the caller's unique id list, so
    // the result can never exceed it. `take` makes that cap explicit (and
    // satisfies the unbounded-findMany guard).
    take: unique.length,
  });
  const allowed = new Set(inTenant.map((p) => p.id));
  return unique.filter((id) => allowed.has(id));
}
