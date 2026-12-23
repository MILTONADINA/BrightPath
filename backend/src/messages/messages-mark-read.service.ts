import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { MessagesConversationsService } from './messages-conversations.service';
import { advanceConversationReadWatermark } from './conversation-write-concurrency.helper';
import { mayAccessGroupMessage } from './conversation-group-window.helper';

// Read-receipt write path extracted from MessagesReadService for Q-10.
// Verifies the caller is a conversation participant + that the cited
// message belongs to that conversation, then advances the
// participant's last_read_at watermark to the message's created_at.
// Sibling of MessagesReadService (which holds the heavy list/get
// query paths) — both inject MessagesConversationsService for the
// shared participant check.

@Injectable()
export class MessagesMarkReadService {
  private readonly logger = new Logger(MessagesMarkReadService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly conversationsService: MessagesConversationsService,
  ) {}

  async markAsRead(
    conversationId: string,
    lastReadMessageId: string,
    userId: string,
    tenantId: string,
  ): Promise<{ success: boolean; readAt: string }> {
    await this.conversationsService.verifyParticipant(
      conversationId,
      userId,
      tenantId,
    );

    const message = await this.prisma.conversation_messages.findFirst({
      where: {
        id: lastReadMessageId,
        conversation_id: conversationId,
        tenant_id: tenantId,
      },
    });

    // FR-029: a message outside the member's window is not there to them.
    if (
      !message ||
      !(await mayAccessGroupMessage(
        this.prisma,
        tenantId,
        userId,
        lastReadMessageId,
      ))
    ) {
      throw new DomainException(
        ErrorCode.RESOURCE_NOT_FOUND,
        'Message not found in this conversation',
        { lastReadMessageId, conversationId },
      );
    }

    const readAt = message.created_at || new Date();

    await advanceConversationReadWatermark(
      this.prisma,
      conversationId,
      userId,
      tenantId,
      readAt,
    );

    this.logger.debug(
      `Marked read: conversation=${conversationId}, user=${userId}, upTo=${lastReadMessageId}`,
    );

    return { success: true, readAt: readAt.toISOString() };
  }
}
