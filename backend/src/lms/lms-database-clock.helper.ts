import { Prisma } from '@prisma/client';

/**
 * The database clock at this moment, not at transaction start. Read it after
 * the school lock: records stamped this way are ordered by the lock, whichever
 * application instance wrote them (FR-014.a).
 */
export async function lmsDatabaseNow(
  tx: Pick<Prisma.TransactionClient, '$queryRaw'>,
): Promise<Date> {
  const [clock] = await tx.$queryRaw<{ now: Date }[]>(
    Prisma.sql`SELECT clock_timestamp() AS now`,
  );
  return clock.now;
}
