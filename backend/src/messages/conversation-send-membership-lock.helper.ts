import { Prisma } from '@prisma/client';

/**
 * INV-CONC-001 (features/feature-31 FR-029): one transaction advisory lock per
 * conversation orders message appends against removals. Appends take the shared
 * form and do not block each other; a removal takes the exclusive form.
 * PostgreSQL queues a new shared request behind a waiting exclusive one, so
 * overlapping sends cannot hold a removal off. A row share lock does not queue
 * that way. Every writer that sets `left_at` MUST take the removal form first.
 */

interface MembershipScope {
  conversationId: string;
  tenantId: string;
}

/** The ids are cast so that any spelling of one id gives the same key. */
function lockKey({ conversationId, tenantId }: MembershipScope): Prisma.Sql {
  return Prisma.sql`hashtextextended(concat_ws(':', 'conversation-membership', ${tenantId}::uuid, ${conversationId}::uuid), 0)`;
}

export async function lockMembershipForSend(
  tx: Pick<Prisma.TransactionClient, '$executeRaw'>,
  scope: MembershipScope,
): Promise<void> {
  await tx.$executeRaw(
    Prisma.sql`SELECT pg_advisory_xact_lock_shared(${lockKey(scope)})`,
  );
}

export async function lockMembershipForRemoval(
  tx: Pick<Prisma.TransactionClient, '$executeRaw'>,
  scope: MembershipScope,
): Promise<void> {
  await tx.$executeRaw(
    Prisma.sql`SELECT pg_advisory_xact_lock(${lockKey(scope)})`,
  );
}
