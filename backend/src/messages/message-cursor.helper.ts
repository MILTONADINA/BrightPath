import { Prisma } from '@prisma/client';

/**
 * R69: compound "before" cursor for conversation_messages pagination.
 *
 * Ordering by (created_at desc, id desc) with a tuple comparison so rows sharing
 * the boundary created_at (same-tick bulk/system inserts) are never dropped
 * between pages — filtering on `created_at < T` alone silently loses the rows
 * still at exactly T when the page boundary lands mid-group. Mirrors the fixed
 * messages-conversations path. Returns an empty filter when there is no cursor.
 */
export function beforeMessageCursor(
  beforeId: string | undefined,
  beforeTs: Date | null,
): Prisma.conversation_messagesWhereInput {
  if (!beforeId || !beforeTs) return {};
  return {
    OR: [
      { created_at: { lt: beforeTs } },
      { created_at: beforeTs, id: { lt: beforeId } },
    ],
  };
}
