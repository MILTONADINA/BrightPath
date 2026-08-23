import { Prisma } from '@prisma/client';

/**
 * R78 idempotency: a double-click on "start conversation" with the same single
 * recipient would create a SECOND direct (1:1) thread, scattering messages. For
 * a 2-member direct conversation, return the existing thread's response shape if
 * one already exists in the tenant with exactly that participant pair (group
 * conversations are legitimately repeatable, so this only dedupes `direct`).
 */
export async function existingDirectConv(
  prisma: Pick<Prisma.TransactionClient, 'conversations'>,
  memberIds: string[],
  tenantId: string,
): Promise<{ id: string; type: string; title: string | null } | null> {
  if (memberIds.length !== 2) return null;
  const existing = await prisma.conversations.findFirst({
    where: {
      tenant_id: tenantId,
      type: 'direct',
      // every participant is one of the pair (no extra members) ...
      conversation_participants: { every: { user_id: { in: memberIds } } },
      // ... and both of the pair are present.
      AND: memberIds.map((id) => ({
        conversation_participants: { some: { user_id: id } },
      })),
    },
  });
  return existing
    ? {
        id: existing.id,
        type: existing.type ?? 'direct',
        title: existing.title,
      }
    : null;
}
