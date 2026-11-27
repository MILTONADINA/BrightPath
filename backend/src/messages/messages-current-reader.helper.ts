import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { conversationRelationshipsCurrent } from './conversation-relationship-current.helper';

/**
 * History reload (FR-028): a participant whose relationship to a
 * relationship-bound counterpart was revoked gets the same refusal as a
 * non-participant, so no content and no count is revealed. Extracted from
 * MessagesConversationsService to keep it under the service line cap.
 */
export async function assertConversationRelationshipsCurrent(
  prisma: PrismaService,
  conversationId: string,
  userId: string,
  tenantId: string,
): Promise<void> {
  if (
    !(await conversationRelationshipsCurrent(
      prisma,
      conversationId,
      userId,
      tenantId,
    ))
  ) {
    throw new DomainException(
      ErrorCode.OPERATION_NOT_PERMITTED,
      'You are not a participant of this conversation',
      { conversationId },
    );
  }
}
