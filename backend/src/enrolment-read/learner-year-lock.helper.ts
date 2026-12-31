import { Prisma } from '@prisma/client';
import { hasMembershipStore, type MembershipReader } from './membership-store';

export interface LearnerYear {
  learnerId: string;
  academicYearId: string;
}

type LockingClient = MembershipReader &
  Partial<Pick<Prisma.TransactionClient, '$executeRaw'>>;

/**
 * Feature 96 FR-023: one advisory lock per tenant, learner and academic year,
 * keyed by a 64-bit hash, held to the end of the transaction. Every writer of
 * a learner's year takes it, in sorted order, before it takes any row lock.
 *
 * The lock only queues writers. A SERIALIZABLE transaction's snapshot may
 * predate the wait, so correctness there rests on serialization failure and
 * retry; a READ COMMITTED writer reads after the lock and sees the commit.
 */
export async function lockLearnerYears(
  db: LockingClient,
  tenantId: string,
  pairs: readonly LearnerYear[],
): Promise<void> {
  // A client without the membership store has no placement to race.
  const store: MembershipReader = db;
  if (!hasMembershipStore(store)) return;
  const execute = db.$executeRaw?.bind(db);
  // A store that cannot lock must not be written through: fail closed.
  if (!execute) throw new Error('lockLearnerYears needs a transaction client');
  const keys = new Set(
    pairs.map((pair) =>
      `enrolment-learner-year:${tenantId}:${pair.learnerId}:${pair.academicYearId}`.toLowerCase(),
    ),
  );
  for (const key of [...keys].sort()) {
    await execute(
      Prisma.sql`SELECT pg_advisory_xact_lock(hashtextextended(${key}, 0))`,
    );
  }
}
