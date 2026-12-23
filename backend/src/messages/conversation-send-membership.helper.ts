import { Prisma } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { assertMaterializationWithinLimit } from '../common/materialization-limit.helper';
import { assertConversationSendNotRestricted } from '../communication/moderation/comm-moderation-restriction-enforce.helper';
import { resolveBlockSuppression } from '../communication/user-block-rules.helper';

/**
 * features/feature-31 FR-029 (BP-MESSAGE-GROUP-001): concurrent send and removal
 * are explicit. ConversationSendPolicyService.assertCanSend decides before the
 * insert transaction, so what it read can be stale by the time the row is
 * written. This helper orders the insert against removal and re-reads inside the
 * transaction. It assumes PostgreSQL READ COMMITTED (the default): each statement
 * sees what committed before it.
 */

/** One past the audience ceiling, so an oversized group is refused, not cut. */
const AUDIENCE_READ_TAKE = 200_001;

interface SendScope {
  conversationId: string;
  senderId: string;
  tenantId: string;
}

/**
 * INV-CONC-001: share-locks every active membership row until the send commits.
 * A removal is an UPDATE of one of these rows, so it either commits before this
 * statement returns (the row is then skipped) or waits for the send. Concurrent
 * sends do not block each other. The count keeps the result to one row.
 */
async function lockActiveMembers(
  tx: Prisma.TransactionClient,
  { conversationId, tenantId }: SendScope,
): Promise<void> {
  await tx.$queryRaw(Prisma.sql`
    SELECT count(*)::int AS locked
      FROM (
        SELECT id
          FROM public.conversation_participants
         WHERE conversation_id = ${conversationId}::uuid
           AND tenant_id = ${tenantId}::uuid
           AND left_at IS NULL
         ORDER BY id
           FOR SHARE
      ) AS members
  `);
}

/** Membership, send restriction and recipient blocks as they stand now. */
async function assertStillAuthorized(
  tx: Prisma.TransactionClient,
  { conversationId, senderId, tenantId }: SendScope,
): Promise<ReadonlySet<string>> {
  const sender = await tx.conversation_participants.findFirst({
    where: {
      conversation_id: conversationId,
      user_id: senderId,
      tenant_id: tenantId,
      left_at: null,
    },
    select: { id: true },
  });
  if (!sender) {
    throw new DomainException(
      ErrorCode.OPERATION_NOT_PERMITTED,
      'You are not a participant of this conversation',
      { conversationId },
    );
  }
  await assertConversationSendNotRestricted(
    tx,
    tenantId,
    senderId,
    conversationId,
  );
  // The audience (up to the ceiling) is read only when there is a block to apply.
  const anyBlock = await tx.comm_user_blocks.findMany({
    where: {
      tenant_id: tenantId,
      state: 'active',
      OR: [{ blocker_id: senderId }, { blockee_id: senderId }],
    },
    select: { blocker_id: true },
    take: 1,
  });
  if (anyBlock.length === 0) return new Set();
  const members = await tx.conversation_participants.findMany({
    where: {
      conversation_id: conversationId,
      tenant_id: tenantId,
      left_at: null,
    },
    select: { user_id: true },
    take: AUDIENCE_READ_TAKE,
  });
  assertMaterializationWithinLimit(
    0,
    members.length,
    'conversation message audience',
  );
  return resolveBlockSuppression(
    tx,
    tenantId,
    senderId,
    members.map((m) => m.user_id).filter((id) => id !== senderId),
  );
}

/**
 * Runs `insert` under the membership lock and then re-decides authority, so that
 * a restriction or block committed while the insert ran is still honoured. A
 * refusal throws and rolls the insert back. A duplicate intent fails in `insert`
 * (P2002) before any refusal, so a replay is never turned into one. Returns the
 * recipients whose delivery is suppressed, read at this point.
 */
export async function insertUnderSendAuthority<T>(
  tx: Prisma.TransactionClient,
  scope: SendScope,
  insert: () => Promise<T>,
): Promise<{ inserted: T; suppressed: ReadonlySet<string> }> {
  await lockActiveMembers(tx, scope);
  const inserted = await insert();
  const suppressed = await assertStillAuthorized(tx, scope);
  return { inserted, suppressed };
}
