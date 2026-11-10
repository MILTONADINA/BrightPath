import type { PrismaService } from '../prisma/prisma.service';

/**
 * feature-36 FR-003 (BP-REVOCATION-001): the durable per-tenant authority
 * generation. Revocation-class transitions bump it inside their own
 * transaction, so a warm instance holding an older generation can see that
 * authority changed. A tenant without a row reads as generation 0.
 */
export type AuthorityGenerationDb = Pick<
  PrismaService,
  'authority_generations'
>;

/** Bump the tenant's generation. Call inside the transaction that revokes. */
export async function bumpAuthorityGeneration(
  tx: AuthorityGenerationDb,
  tenantId: string,
): Promise<bigint> {
  const row = await tx.authority_generations.upsert({
    where: { tenant_id: tenantId },
    create: { tenant_id: tenantId, generation: BigInt(1) },
    update: { generation: { increment: 1 } },
    select: { generation: true },
  });
  return row.generation;
}
