import { Prisma } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { assertMaterializationWithinLimit } from '../common/materialization-limit.helper';
import { assertConversationSendNotRestricted } from '../communication/moderation/comm-moderation-restriction-enforce.helper';
import { resolveBlockSuppression } from '../communication/user-block-rules.helper';
import { lockMembershipForSend } from './conversation-send-membership-lock.helper';
import { claimConversationDailySlot } from './conversation-send-policy.helper';
import { isOutsideSchool } from './conversation-group-school.helper';
import { assertNoUncoveredMember } from './conversation-send-membership-audience.helper';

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

/** `covered`: the recipients read before the send policy decided. */
type InsertScope = SendScope & {
  covered: ReadonlySet<string>;
  /** Set when the tenant limits sends a day; the slot is claimed here. */
  dailyLimit?: number;
};

/** Membership, send restriction and recipient blocks as they stand now. */
async function assertStillAuthorized(
  tx: Prisma.TransactionClient,
  { conversationId, senderId, tenantId, covered }: InsertScope,
): Promise<ReadonlySet<string>> {
  const sender = await tx.conversation_participants.findFirst({
    where: {
      conversation_id: conversationId,
      user_id: senderId,
      tenant_id: tenantId,
      left_at: null,
    },
    select: {
      id: true,
      conversations: { select: { type: true, created_by: true } },
    },
  });
  const outside =
    sender?.conversations?.type === 'group' &&
    (await isOutsideSchool(
      tx,
      tenantId,
      sender.conversations.created_by,
      senderId,
    ));
  if (!sender || outside) {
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
  await assertNoUncoveredMember(
    tx,
    { conversationId, senderId, tenantId },
    covered,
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
 * Runs `insert` under the shared membership lock and then re-decides authority, so that
 * a restriction, block or new member committed while the insert ran is still honoured. A
 * refusal throws and rolls the insert back. A duplicate intent fails in `insert`
 * (P2002) before any refusal, so a replay is never turned into one. The daily
 * slot is claimed last, so a refused send uses none. Returns the recipients whose
 * delivery is suppressed, read at this point.
 */
export async function insertUnderSendAuthority<T>(
  tx: Prisma.TransactionClient,
  scope: InsertScope,
  insert: () => Promise<T>,
): Promise<{ inserted: T; suppressed: ReadonlySet<string> }> {
  await lockMembershipForSend(tx, scope);
  const inserted = await insert();
  const suppressed = await assertStillAuthorized(tx, scope);
  const { tenantId, senderId, dailyLimit } = scope;
  if (dailyLimit !== undefined) {
    await claimConversationDailySlot(tx, tenantId, senderId, dailyLimit);
  }
  return { inserted, suppressed };
}
