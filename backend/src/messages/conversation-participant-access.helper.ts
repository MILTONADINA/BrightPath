import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { PrismaService } from '../prisma/prisma.service';
import { isOutsideSchool } from './conversation-group-school.helper';

/**
 * A current participant, and in a group one who is still in its school
 * (features/feature-31 FR-029 rule 5). `leaving` asks for membership only.
 */
export async function assertActiveParticipant(
  prisma: PrismaService,
  who: { conversationId: string; userId: string; tenantId: string },
  options: { leaving?: boolean },
): Promise<void> {
  const { conversationId, userId, tenantId } = who;
  const participant = await prisma.conversation_participants.findFirst({
    where: {
      conversation_id: conversationId,
      user_id: userId,
      tenant_id: tenantId,
      left_at: null,
    },
    include: { conversations: { select: { type: true, created_by: true } } },
  });
  const group = participant?.conversations?.type === 'group';
  if (
    !participant ||
    (group &&
      !options.leaving &&
      (await isOutsideSchool(
        prisma,
        tenantId,
        participant.conversations.created_by,
        userId,
      )))
  ) {
    throw new DomainException(
      ErrorCode.OPERATION_NOT_PERMITTED,
      'You are not a participant of this conversation',
      { conversationId },
    );
  }
}
