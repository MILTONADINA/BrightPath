import { createHash } from 'node:crypto';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

/**
 * US-52.1 / FR-002 / O-52-3: a total that claims completeness must be a
 * SNAPSHOT. The page rows and the cohort count are read inside ONE
 * REPEATABLE READ transaction, so they describe the same database state, and
 * `as_of` is the database's own transaction timestamp (`now()`), not the time
 * the Node process happened to finish. A LIVE count is not offered in release 1.
 */
export interface SnapshotListResult<T> {
  value: T;
  as_of: string;
}

/**
 * The database transaction timestamp of the snapshot a read runs in. Callers
 * that already own a REPEATABLE READ transaction use this for `as_of`.
 */
export async function transactionAsOf(
  tx: Pick<Prisma.TransactionClient, '$queryRaw'>,
): Promise<string> {
  const [{ now }] = await tx.$queryRaw<
    Array<{ now: Date }>
  >`SELECT now() AS now`;
  return new Date(now).toISOString();
}

/** Runs `read` in one REPEATABLE READ transaction and stamps its snapshot time. */
export async function readListSnapshot<T>(
  prisma: PrismaService,
  read: (tx: Prisma.TransactionClient) => Promise<T>,
): Promise<SnapshotListResult<T>> {
  return prisma.$transaction(
    async (tx) => {
      const asOf = await transactionAsOf(tx);
      const value = await read(tx);
      return { value, as_of: asOf };
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead },
  );
}

/**
 * FR-002 label set for an offset-paged list: `page_count` is THIS page only,
 * `cohort_total` is the authoritative count from the same snapshot as the rows,
 * `total` is kept as the same number for compatibility.
 */
export function cohortListMeta(input: {
  page: number;
  limit: number;
  cohortTotal: number;
  pageCount: number;
  asOf: string;
  scope: Record<string, unknown>;
}) {
  return {
    total: input.cohortTotal,
    cohort_total: input.cohortTotal,
    page: input.page,
    limit: input.limit,
    hasMore: input.page * input.limit < input.cohortTotal,
    page_count: input.pageCount,
    completeness: 'SNAPSHOT' as const,
    as_of: input.asOf,
    scope_digest: scopeDigest(input.scope),
  };
}

/**
 * Digest of the exact scope a total was computed over (tenant, school leaves,
 * filters). Two totals with different digests are not comparable.
 */
export function scopeDigest(parts: Record<string, unknown>): string {
  const canonical = JSON.stringify(
    Object.keys(parts)
      .sort()
      .reduce<Record<string, unknown>>((acc, key) => {
        acc[key] = parts[key];
        return acc;
      }, {}),
  );
  return createHash('sha256').update(canonical).digest('hex');
}
