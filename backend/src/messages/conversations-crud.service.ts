import { Inject, Injectable, Optional } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { MessagesConversationsService } from './messages-conversations.service';
import { MessagesSendService } from './messages-send.service';
import { CreateMessageDto, ContentType } from './dto/create-message.dto';
import { MessageResponseDto } from './dto/message-response.dto';
import {
  CreateConversationDto,
  SendConversationMessageDto,
  EditConversationMessageDto,
} from './dto/conversation-crud.dto';
import {
  ConversationGroupCreationService,
  NO_GROUP_CREATION,
} from './conversation-group-creation.service';
import { openConversation } from './conversation-open.helper';
import { beforeMessageCursor } from './message-cursor.helper';
import {
  advanceConversationReadWatermark,
  type ConversationWriteResult,
} from './conversation-write-concurrency.helper';
import { ConversationSendPolicyService } from './conversation-send-policy.service';
import { updateOwnMessageWithHistory } from './conversation-message-history.helper';
import { sanitizeMessageForHistory } from './conversation-message-sanitizer.helper';
import {
  projectMessagesForViewer,
  visibleConversationHistoryWhere,
} from './message-visibility.helper';
import { messageView } from './message-restricted-view.helper';

/** Direct-messaging CRUD for `/conversations/*`. Tenant = caller JWT. */
@Injectable()
export class ConversationsCrudService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly conversations: MessagesConversationsService,
    private readonly sendService: MessagesSendService,
    private readonly sendPolicy: ConversationSendPolicyService,
    @Optional()
    @Inject(ConversationGroupCreationService)
    private readonly groups: Pick<
      ConversationGroupCreationService,
      'assertCanCreate'
    > = NO_GROUP_CREATION,
  ) {}

  createConversation(
    dto: CreateConversationDto,
    userId: string,
    tenantId: string,
  ): Promise<ConversationWriteResult> {
    return openConversation(
      { prisma: this.prisma, sendPolicy: this.sendPolicy, groups: this.groups },
      { dto, userId, tenantId },
    );
  }

  async listMessages(
    conversationId: string,
    userId: string,
    tenantId: string,
    limit: number,
    before?: string,
  ): Promise<MessageResponseDto[]> {
    await this.conversations.verifyCurrentReader(
      conversationId,
      userId,
      tenantId,
    );
    const beforeTs = before
      ? await this.conversations.getMessageTimestamp(
          before,
          conversationId,
          tenantId,
        )
      : null;
    const rows = await this.prisma.conversation_messages.findMany({
      where: {
        conversation_id: conversationId,
        tenant_id: tenantId,
        is_deleted: false,
        ...(await visibleConversationHistoryWhere(
          this.prisma,
          tenantId,
          conversationId,
          userId,
        )),
        ...beforeMessageCursor(before, beforeTs),
      },
      orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
      take: Math.min(limit, 100),
      include: { users: true },
    });
    // FR-006: a restricted message is returned only as its moderated projection.
    return projectMessagesForViewer(
      this.prisma,
      tenantId,
      rows.reverse(),
      (m, moderated) =>
        this.conversations.toMessageResponse(m, tenantId, moderated),
    );
  }

  sendMessage(
    dto: SendConversationMessageDto & { conversation_id: string },
    senderId: string,
    tenantId: string,
  ): Promise<MessageResponseDto> {
    const payload: CreateMessageDto = {
      conversationId: dto.conversation_id,
      content: dto.content,
      contentType: dto.message_type
        ? (dto.message_type as unknown as ContentType)
        : ContentType.TEXT,
      attachmentUrl: dto.attachment_url,
      attachmentFileId: dto.attachment_file_id,
      clientMessageId: dto.clientMessageId,
    };
    return this.sendService.sendMessage(payload, senderId, tenantId);
  }

  async markRead(
    conversationId: string,
    userId: string,
    tenantId: string,
  ): Promise<{ success: boolean; readAt: string }> {
    await this.conversations.verifyParticipant(
      conversationId,
      userId,
      tenantId,
    );
    const readAt = new Date();
    await advanceConversationReadWatermark(
      this.prisma,
      conversationId,
      userId,
      tenantId,
      readAt,
    );
    return { success: true, readAt: readAt.toISOString() };
  }

  async editMessage(
    messageId: string,
    dto: EditConversationMessageDto,
    userId: string,
    tenantId: string,
  ): Promise<MessageResponseDto> {
    const updated = await updateOwnMessageWithHistory(
      this.prisma,
      messageId,
      userId,
      tenantId,
      'edited',
      (msg) => ({
        content: sanitizeMessageForHistory(dto.content), // FR-025
        is_edited: true,
        updated_at: new Date(),
        attachments: (msg.attachments as Prisma.JsonObject | null) ?? {},
      }),
    );
    return messageView(this.prisma, this.conversations, updated, tenantId);
  }

  async deleteMessage(
    messageId: string,
    userId: string,
    tenantId: string,
  ): Promise<{ success: boolean }> {
    await updateOwnMessageWithHistory(
      this.prisma,
      messageId,
      userId,
      tenantId,
      'retracted',
      () => ({ is_deleted: true, updated_at: new Date() }),
    );
    return { success: true };
  }
}
