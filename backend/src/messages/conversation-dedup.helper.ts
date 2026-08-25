import { Prisma } from '@prisma/client';

/**
 * R78 idempotency: a double-click on "start conversation" with the same single
 * recipient would create a SECOND direct (1:1) thread, scattering messages. For
 * a 2-member direct conversation, return the existing thread's response shape if
 * one already exists in the tenant with exactly that participant pair (group
 * conversations are legitimately repeatable, so this only dedupes `direct`).
 */
export async function existingDirectConv(
  prisma: Pick<
    Prisma.TransactionClient,
    'conversations' | 'conversation_participants'
  >,
  memberIds: string[],
  tenantId: string,
): Promise<{ id: string; type: string; title: string | null } | null> {
  if (memberIds.length !== 2) return null;
  const existing = await prisma.conversations.findFirst({
    where: {
      tenant_id: tenantId,
      type: 'direct',
      // every participant is one of the pair (no extra members) ...
      conversation_participants: {
        every: { tenant_id: tenantId, user_id: { in: memberIds } },
      },
      // ... and both of the pair are present.
      AND: memberIds.map((id) => ({
        conversation_participants: {
          some: { tenant_id: tenantId, user_id: id },
        },
      })),
    },
  });
  if (!existing) return null;

  // A prior participant may have left, and the thread may have been archived.
  // Dedup is useful only if the returned relationship is immediately usable.
  // This runs under the direct-pair advisory lock, so reactivation and the
  // caller's create decision are one database-serialized operation.
  await prisma.conversation_participants.updateMany({
    where: {
      tenant_id: tenantId,
      conversation_id: existing.id,
      user_id: { in: memberIds },
    },
    data: { left_at: null, updated_at: new Date() },
  });
  await prisma.conversations.updateMany({
    where: { id: existing.id, tenant_id: tenantId },
    data: { is_archived: false, updated_at: new Date() },
  });
  return {
    id: existing.id,
    type: existing.type ?? 'direct',
    title: existing.title,
  };
}
