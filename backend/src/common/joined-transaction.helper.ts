import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

/**
 * A database client a write may run on: the PrismaService itself or the
 * interactive-transaction client of an outer unit of work. Passing the outer
 * transaction client lets several writes (for example an offline intent claim,
 * the domain write and the intent commit, FR-011) share one transaction.
 */
export type JoinableDbClient = Prisma.TransactionClient;

export const SERIALIZABLE_TX = {
  isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
} as const;

export interface JoinedTransactionOptions {
  isolationLevel?: Prisma.TransactionIsolationLevel;
}

/**
 * Prisma marks an interactive-transaction client with this symbol. Such a client
 * also has `$transaction` (a nested start), so that method alone does not tell
 * the two apart. sync-native-intent-journey.postgres.repo-contract.test.ts pins
 * the marker against the real client.
 */
const TRANSACTION_SCOPE = Symbol.for('prisma.client.transaction.scope_context');

/** True for the top-level client; false for an outer transaction client. */
export function isTopLevelDbClient(db: JoinableDbClient): db is PrismaService {
  return (
    '$transaction' in db &&
    typeof db.$transaction === 'function' &&
    (db as { [TRANSACTION_SCOPE]?: unknown })[TRANSACTION_SCOPE] === undefined
  );
}

/**
 * Runs `work` in a transaction. When `db` is already a transaction client the
 * work joins that transaction instead of nesting a second one, so a rollback of
 * the outer unit also rolls back this write; the outer unit owns the isolation.
 */
export function withJoinedTransaction<T>(
  db: JoinableDbClient,
  work: (tx: JoinableDbClient) => Promise<T>,
  options?: JoinedTransactionOptions,
): Promise<T> {
  if (!isTopLevelDbClient(db)) return work(db);
  return options ? db.$transaction(work, options) : db.$transaction(work);
}
