import { Prisma, PrismaClient } from '@prisma/client';

/**
 * Serialize a create decision on a stable, tenant-bound natural key.
 *
 * INV-CONC-001: an application read followed by create is not an arbiter. The
 * transaction-scoped PostgreSQL lock makes the database order contenders; the
 * waiter performs its lookup only after the winner commits or rolls back.
 */
export function withNaturalKeyLock<T>(
  prisma: Pick<PrismaClient, '$transaction'>,
  namespace: string,
  identity: readonly unknown[],
  work: (tx: Prisma.TransactionClient) => Promise<T>,
  options?: {
    isolationLevel: Prisma.TransactionIsolationLevel;
    timeout?: number;
  },
): Promise<T> {
  const key = `${namespace}:${JSON.stringify(identity)}`;
  const locked = async (tx: Prisma.TransactionClient) => {
    await tx.$executeRaw(
      Prisma.sql`SELECT pg_advisory_xact_lock(hashtextextended(${key}, 0))`,
    );
    return work(tx);
  };
  return options
    ? prisma.$transaction(locked, options)
    : prisma.$transaction(locked);
}
