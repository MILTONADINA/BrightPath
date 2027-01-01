import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { withNaturalKeyLock } from '../common/natural-key-lock.helper';
import { existingDirectConv } from './conversation-dedup.helper';
import {
  groupSchoolId,
  recordMembershipChanges,
} from './conversation-membership-record.helper';
import {
  ConversationType,
  CreateConversationDto,
} from './dto/conversation-crud.dto';

export interface ConversationWriteResult {
  id: string;
  type: string;
  title: string | null;
}

async function insertConversation(
  tx: Prisma.TransactionClient,
  dto: CreateConversationDto,
  userId: string,
  tenantId: string,
  memberIds: string[],
): Promise<ConversationWriteResult> {
  const created = await tx.conversations.create({
    data: {
      tenant_id: tenantId,
      type: dto.type,
      title: dto.name ?? null,
      created_by: userId,
      last_message_at: new Date(),
    },
  });
  await tx.conversation_participants.createMany({
    data: memberIds.map((id) => ({
      tenant_id: tenantId,
      conversation_id: created.id,
      user_id: id,
      role: id === userId ? 'admin' : 'member',
    })),
    skipDuplicates: true,
  });
  // FR-029 rule 4: the members a group starts with are additions too.
  if (dto.type === ConversationType.GROUP) {
    await recordMembershipChanges(tx, {
      tenantId,
      organizationId: await groupSchoolId(tx, tenantId, userId),
      conversationId: created.id,
      actorId: userId,
      action: 'add',
      memberIds,
    });
  }
  return {
    id: created.id,
    type: created.type ?? 'direct',
    title: created.title,
  };
}

/**
 * INV-CONC-001 — serialize a direct-conversation natural key before checking.
 * A pre-transaction lookup is not an arbiter: two requests can both see no
 * row. The transaction-scoped advisory lock orders the pair, and the waiter
 * rechecks only after the winner commits. Group conversations remain repeatable.
 */
export function createConversationWithArbitration(
  prisma: PrismaService,
  dto: CreateConversationDto,
  userId: string,
  tenantId: string,
  memberIds: string[],
  // FR-024.f: asked on the writing transaction, after any lock.
  admit: (tx: Prisma.TransactionClient) => Promise<void> = () =>
    Promise.resolve(),
): Promise<ConversationWriteResult> {
  if (dto.type !== ConversationType.DIRECT) {
    return prisma.$transaction(async (tx) => {
      await admit(tx);
      return insertConversation(tx, dto, userId, tenantId, memberIds);
    });
  }
  const pair = [...memberIds].sort();
  return withNaturalKeyLock(
    prisma,
    'direct-conversation',
    [tenantId, ...pair],
    async (tx) => {
      await admit(tx);
      return (
        (await existingDirectConv(tx, pair, tenantId)) ??
        insertConversation(tx, dto, userId, tenantId, pair)
      );
    },
  );
}

/**
 * Advance, never replace, a read cursor. The comparison and write are one SQL
 * statement, so an older device/offline replay cannot commit after a newer
 * cursor and move the watermark backwards (INV-CONC-001).
 */
export async function advanceConversationReadWatermark(
  prisma: Pick<Prisma.TransactionClient, '$executeRaw'>,
  conversationId: string,
  userId: string,
  tenantId: string,
  readAt: Date,
): Promise<void> {
  await prisma.$executeRaw(Prisma.sql`
    UPDATE conversation_participants
       SET last_read_at = GREATEST(
             COALESCE(last_read_at, ${readAt}),
             ${readAt}
           ),
           updated_at = CURRENT_TIMESTAMP
     WHERE conversation_id = ${conversationId}
       AND user_id = ${userId}
       AND tenant_id = ${tenantId}
  `);
}
