import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { MessagesQueryDto } from './dto/messages-query.dto';
import {
  MessageResponseDto,
  PaginatedMessagesResponseDto,
} from './dto/message-response.dto';
import { FilesStorageService } from '../files/files-storage.service';
import { freshMessageAttachmentUrl } from './messages-attachment.helper';
import {
  projectMessagesForViewer,
  visibleConversationHistoryWhere,
} from './message-visibility.helper';
import { assertConversationRelationshipsCurrent } from './messages-current-reader.helper';
import { isOutsideSchool } from './conversation-group-school.helper';

/** FR-006: the contentType marker of a message shown only as its moderated projection. */
export const MODERATED_CONTENT_TYPE = 'moderated';

@Injectable()
export class MessagesConversationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: FilesStorageService,
  ) {}

  async listMessages(
    query: MessagesQueryDto,
    userId: string,
    tenantId: string,
  ): Promise<PaginatedMessagesResponseDto> {
    const limit = query.limit || 50;
    await this.verifyCurrentReader(query.conversationId, userId, tenantId);

    // Compound cursor: order by (created_at desc, id desc) and page with a
    // tuple comparison so rows sharing the boundary created_at (same-tick bulk/
    // system inserts) are never dropped between pages.
    const cursorTimestamp = query.after
      ? await this.getMessageTimestamp(
          query.after,
          query.conversationId,
          tenantId,
        )
      : null;
    const cursorCondition = cursorTimestamp
      ? {
          OR: [
            { created_at: { lt: cursorTimestamp } },
            { created_at: cursorTimestamp, id: { lt: query.after } },
          ],
        }
      : {};

    const messages = await this.prisma.conversation_messages.findMany({
      where: {
        conversation_id: query.conversationId,
        tenant_id: tenantId,
        is_deleted: false,
        // FR-001: suppressed messages and hidden counterparts (block, revoked
        // relationship) are excluded before the page cap.
        ...(await visibleConversationHistoryWhere(
          this.prisma,
          tenantId,
          query.conversationId,
          userId,
        )),
        ...cursorCondition,
      },
      include: { users: true },
      orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
      take: limit + 1,
    });

    const hasMore = messages.length > limit;
    const pageMessages = hasMore ? messages.slice(0, limit) : messages;

    return {
      data: await projectMessagesForViewer(
        this.prisma,
        tenantId,
        pageMessages,
        (m, moderated) => this.toMessageResponse(m, tenantId, moderated),
      ),
      nextCursor:
        hasMore && pageMessages.length > 0
          ? pageMessages[pageMessages.length - 1].id
          : null,
      hasMore,
    };
  }

  /**
   * `moderated` (FR-006): the message is under a moderation restriction, so only the
   * permitted projection is returned: no body, no attachment capability, the
   * 'moderated' marker. The stored content and its versions are untouched.
   */
  async toMessageResponse(
    message: Record<string, unknown>,
    tenantId: string,
    moderated = false,
  ): Promise<MessageResponseDto> {
    const attachments = message['attachments'] as Record<
      string,
      unknown
    > | null;
    return {
      id: message['id'] as string,
      conversationId: message['conversation_id'] as string,
      sender: { id: message['sender_id'] as string, displayName: undefined },
      content: moderated ? '' : (message['content'] as string),
      contentType: moderated
        ? MODERATED_CONTENT_TYPE
        : (message['message_type'] as string) || 'text',
      attachmentUrl: moderated
        ? null
        : await freshMessageAttachmentUrl(
            this.prisma,
            this.storage,
            attachments,
            tenantId,
            message['id'] as string,
          ),
      clientMessageId: attachments?.['clientMessageId'] as string | null,
      replyToId: (message['reply_to_id'] as string) || null,
      isEdited: (message['is_edited'] as boolean) || false,
      createdAt: ((message['created_at'] as Date) || new Date()).toISOString(),
      updatedAt: (message['updated_at'] as Date)?.toISOString(),
    };
  }

  async verifyParticipant(
    conversationId: string,
    userId: string,
    tenantId: string,
    options: { leaving?: boolean } = {},
  ): Promise<void> {
    const participant = await this.prisma.conversation_participants.findFirst({
      where: {
        conversation_id: conversationId,
        user_id: userId,
        tenant_id: tenantId,
        left_at: null,
      },
      include: { conversations: { select: { type: true, created_by: true } } },
    });
    const group =
      participant?.conversations?.type === 'group' && !options.leaving;

    // FR-029 rule 5: a member outside the group's school reads and sends nothing.
    if (
      !participant ||
      (group &&
        (await isOutsideSchool(
          this.prisma,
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

  /**
   * History reload (FR-028): a participant whose relationship to a
   * relationship-bound counterpart was revoked gets the same refusal as a
   * non-participant, so no content and no count is revealed.
   */
  async verifyCurrentReader(
    conversationId: string,
    userId: string,
    tenantId: string,
  ): Promise<void> {
    await this.verifyParticipant(conversationId, userId, tenantId);
    await assertConversationRelationshipsCurrent(
      this.prisma,
      conversationId,
      userId,
      tenantId,
    );
  }

  async getMessageTimestamp(
    messageId: string,
    conversationId: string,
    tenantId: string,
  ): Promise<Date> {
    const msg = await this.prisma.conversation_messages.findFirst({
      where: {
        id: messageId,
        conversation_id: conversationId,
        tenant_id: tenantId,
      },
      select: { created_at: true },
    });

    if (!msg?.created_at) {
      throw new DomainException(
        ErrorCode.RESOURCE_NOT_FOUND,
        'Cursor message not found',
        { messageId },
      );
    }

    return msg.created_at;
  }
}
