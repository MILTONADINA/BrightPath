import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

/**
 * Serialize a create decision on a stable, tenant-bound natural key.
 *
 * INV-CONC-001: an application read followed by create is not an arbiter. The
 * transaction-scoped PostgreSQL lock makes the database order contenders; the
 * waiter performs its lookup only after the winner commits or rolls back.
 */
export function withNaturalKeyLock<T>(
  prisma: PrismaService,
  namespace: string,
  identity: readonly unknown[],
  work: (tx: Prisma.TransactionClient) => Promise<T>,
): Promise<T> {
  const key = `${namespace}:${JSON.stringify(identity)}`;
  return prisma.$transaction(async (tx: Prisma.TransactionClient) => {
    await tx.$executeRaw(
      Prisma.sql`SELECT pg_advisory_xact_lock(hashtextextended(${key}, 0))`,
    );
    return work(tx);
  });
}
