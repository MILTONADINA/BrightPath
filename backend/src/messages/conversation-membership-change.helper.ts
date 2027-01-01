import type { Prisma } from '@prisma/client';
import { recordMembershipChanges } from './conversation-membership-record.helper';

export interface MembershipChange {
  tenantId: string;
  conversationId: string;
  actorId: string;
  organizationId: string | null;
}

/**
 * Adds members inside one transaction and records exactly those who were not
 * members before. A re-added member starts a new join (FR-029 rule 2). Returns
 * the count of genuinely new participant rows.
 */
export async function addMembers(
  tx: Prisma.TransactionClient,
  change: MembershipChange,
  userIds: string[],
  // FR-024.f: asked after the row lock, before any membership write.
  admit: () => Promise<void> = () => Promise.resolve(),
): Promise<number> {
  const { tenantId, conversationId } = change;
  // Row lock: concurrent changes of one conversation record each member once.
  await tx.conversations.updateMany({
    where: { id: conversationId, tenant_id: tenantId },
    data: { updated_at: new Date() },
  });
  await admit();
  const active = await tx.conversation_participants.findMany({
    where: {
      conversation_id: conversationId,
      tenant_id: tenantId,
      user_id: { in: userIds },
      left_at: null,
    },
    select: { user_id: true },
    take: userIds.length,
  });
  // A departed member still has a row, which createMany would skip.
  await tx.conversation_participants.updateMany({
    where: {
      conversation_id: conversationId,
      tenant_id: tenantId,
      user_id: { in: userIds },
      left_at: { not: null },
    },
    data: { left_at: null, role: 'member', joined_at: new Date() },
  });
  const created = await tx.conversation_participants.createMany({
    data: userIds.map((userId) => ({
      tenant_id: tenantId,
      conversation_id: conversationId,
      user_id: userId,
      role: 'member',
    })),
    skipDuplicates: true,
  });
  const already = new Set(active.map((row) => row.user_id));
  await recordMembershipChanges(tx, {
    ...change,
    action: 'add',
    memberIds: userIds.filter((id) => !already.has(id)),
  });
  return created.count;
}

/** Soft departure (history stays attributable), recorded for a group. */
export async function removeMember(
  tx: Prisma.TransactionClient,
  change: MembershipChange & { isGroup: boolean },
  userId: string,
): Promise<void> {
  const removed = await tx.conversation_participants.updateMany({
    where: {
      conversation_id: change.conversationId,
      user_id: userId,
      tenant_id: change.tenantId,
      left_at: null,
    },
    data: { left_at: new Date() },
  });
  if (change.isGroup && removed.count > 0) {
    await recordMembershipChanges(tx, {
      ...change,
      action: 'remove',
      memberIds: [userId],
    });
  }
}
