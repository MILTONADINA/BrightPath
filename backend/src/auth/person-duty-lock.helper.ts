import { Prisma } from '@prisma/client';
import { canonicalPersonId, canonicalTenantId } from './canonical-ids.helper';

/**
 * The one lock per tenant and person that every grant writer takes inside its
 * transaction, before it reads the person's live grants and the duty conflicts
 * (feature-30 FR-037). Without it two writes can each miss the other. It is
 * held to the end of the transaction.
 *
 * Lock order, everywhere: the school grant lock (lockSchoolGrants) first, then
 * this one. A writer that takes both the other way round can deadlock.
 *
 * The key is the one the held-duty read of feature-82 already takes.
 */
export async function lockPersonDuties(
  tx: Pick<Prisma.TransactionClient, '$executeRaw'>,
  tenantId: string,
  personId: string,
): Promise<void> {
  const key = `access-duty:${canonicalTenantId(tenantId)}:${canonicalPersonId(personId)}`;
  await tx.$executeRaw(
    Prisma.sql`SELECT pg_advisory_xact_lock(hashtextextended(${key}, 0))`,
  );
}
