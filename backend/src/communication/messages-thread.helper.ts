import { Prisma } from '@prisma/client';

/** Prisma filter limiting a message lookup to the caller's own messages. */
export function participantMessageWhere(
  userId: string,
  tenantId: string,
): Prisma.messagesWhereInput {
  return {
    OR: [
      { sender_id: userId },
      // A deleted delivery no longer makes the caller a participant.
      {
        message_recipients: {
          some: {
            recipient_id: userId,
            tenant_id: tenantId,
            deleted_at: null,
          },
        },
      },
    ],
  };
}
