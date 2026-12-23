/**
 * CTO-LOGIN-BUDGET-001: the account-wide sign-in ceiling for unfamiliar
 * addresses is lifted when the owner COMPLETES recovery (a completed reset
 * proves control of the mailbox and replaces the credential the strangers were
 * guessing). Recovery itself never depends on this ceiling: its routes use the
 * separate ceremony counters, so the owner can always reach it.
 *
 * Only the two live half-day buckets of that one account's counter are
 * zeroed; the per-address and global counters, and every familiar-address
 * marker, are untouched. A failure never changes the recovery outcome.
 *
 * SEC-120: the counter folds mailbox +tags, so accounts can share it. It is
 * lifted only when no other live account folds to the same identifier:
 * recovering one sibling must not reopen guessing against another.
 */
import { Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { PrismaService } from '../../prisma/prisma.service';
import {
  UNFAMILIAR_ACCOUNT_BUCKETS,
  UNFAMILIAR_ACCOUNT_DAY_SECONDS,
  unfamiliarBudgetKey,
} from './login-budget.helper';
import { LOGIN_BUDGET_THROTTLER } from './login-budget-guard.helper';
import type { RollingStorage } from './rolling-counter.helper';

const logger = new Logger('LoginCeilingLift');

export async function liftUnfamiliarCeiling(
  storage: RollingStorage,
  identifier: string,
): Promise<void> {
  if (!storage.clearWindows) return;
  await storage.clearWindows(
    unfamiliarBudgetKey(identifier),
    (UNFAMILIAR_ACCOUNT_DAY_SECONDS / UNFAMILIAR_ACCOUNT_BUCKETS) * 1000,
    LOGIN_BUDGET_THROTTLER,
  );
}

/**
 * The SQL form of normalizeBudgetIdentifier for a stored address: NFKC,
 * trimmed, lower-cased, a mailbox's local-part +tag removed.
 */
const foldedEmail = (column: Prisma.Sql): Prisma.Sql => Prisma.sql`
  regexp_replace(
    lower(btrim(normalize(${column}, NFKC))),
    '^([^@+]+)\\+[^@]*(@[^@]+)$', '\\1\\2')`;

/**
 * Looks the account's sign-in name up by id, then lifts its ceiling unless
 * another live account shares it.
 */
export async function liftUnfamiliarCeilingForUser(
  db: Pick<PrismaService, '$queryRaw'>,
  storage: RollingStorage,
  userId: string,
): Promise<void> {
  try {
    const rows = await db.$queryRaw<
      Array<{ email: string | null; shared: boolean }>
    >(Prisma.sql`
      SELECT u.email, EXISTS (
        SELECT 1 FROM auth.users o
         WHERE o.id <> u.id AND o.deleted_at IS NULL
           AND ${foldedEmail(Prisma.sql`o.email`)}
             = ${foldedEmail(Prisma.sql`u.email`)}
      ) AS shared
      FROM auth.users u WHERE u.id = ${userId}::uuid LIMIT 1`);
    const account = rows[0];
    if (account?.email && !account.shared)
      await liftUnfamiliarCeiling(storage, account.email);
  } catch {
    logger.warn('unfamiliar-address ceiling could not be lifted');
  }
}
