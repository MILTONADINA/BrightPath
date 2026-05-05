import { Injectable, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { NotificationService } from '../notifications/notification.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { CreateMessageDto } from './dto/create-message.dto';
import { MessagesQueryDto } from './dto/messages-query.dto';
import {
  MessageResponseDto,
  PaginatedMessagesResponseDto,
} from './dto/message-response.dto';

@Injectable()
export class MessagesConversationsService {
  private readonly logger = new Logger(MessagesConversationsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly notificationService: NotificationService,
  ) {}

  async sendMessage(
    dto: CreateMessageDto,
    senderId: string,
    tenantId: string,
  ): Promise<MessageResponseDto> {
    await this.verifyParticipant(dto.conversationId, senderId, tenantId);

    if (dto.clientMessageId) {
      const existing = await this.prisma.conversation_messages.findFirst({
        where: {
          conversation_id: dto.conversationId,
          sender_id: senderId,
          tenant_id: tenantId,
          content: dto.content,
        },
        include: { users: true },
      });

      if (existing) {
        const meta = existing.attachments as Record<string, unknown> | null;
        if (
          meta &&
          typeof meta === 'object' &&
          meta['clientMessageId'] === dto.clientMessageId
        ) {
          this.logger.debug(
            `Idempotent message hit: clientMessageId=${dto.clientMessageId}`,
          );
          return this.toMessageResponse(existing);
        }
      }
    }

    const attachments: Record<string, unknown> = {
      clientMessageId: dto.clientMessageId,
    };
    if (dto.attachmentUrl) {
      attachments['url'] = dto.attachmentUrl;
    }

    const message = await this.prisma.$transaction(async (tx) => {
      const msg = await tx.conversation_messages.create({
        data: {
          tenant_id: tenantId,
          conversation_id: dto.conversationId,
          sender_id: senderId,
          content: dto.content,
          message_type: dto.contentType || 'text',
          reply_to_id: dto.replyToId || null,
          attachments: attachments as Prisma.InputJsonValue,
        },
        include: { users: true },
      });

      await tx.conversations.update({
        where: { id: dto.conversationId },
        data: { last_message_at: new Date(), updated_at: new Date() },
      });

      return msg;
    });

    this.logger.log(
      `Message sent: ${message.id} in conversation ${dto.conversationId} by ${senderId}`,
    );

    this.notifyConversationParticipants(
      dto.conversationId,
      senderId,
      tenantId,
      dto.content,
    ).catch((e) =>
      this.logger.warn(`Message notification failed (non-fatal): ${e}`),
    );

    return this.toMessageResponse(message);
  }

  async listMessages(
    query: MessagesQueryDto,
    userId: string,
    tenantId: string,
  ): Promise<PaginatedMessagesResponseDto> {
    const limit = query.limit || 50;
    await this.verifyParticipant(query.conversationId, userId, tenantId);

    const cursorCondition = query.after
      ? { created_at: { lt: await this.getMessageTimestamp(query.after) } }
      : {};

    const messages = await this.prisma.conversation_messages.findMany({
      where: {
        conversation_id: query.conversationId,
        tenant_id: tenantId,
        is_deleted: false,
        ...cursorCondition,
      },
      include: { users: true },
      orderBy: { created_at: 'desc' },
      take: limit + 1,
    });

    const hasMore = messages.length > limit;
    const pageMessages = hasMore ? messages.slice(0, limit) : messages;

    return {
      data: pageMessages.map((m) => this.toMessageResponse(m)),
      nextCursor:
        hasMore && pageMessages.length > 0
          ? pageMessages[pageMessages.length - 1].id
          : null,
      hasMore,
    };
  }

  toMessageResponse(message: Record<string, unknown>): MessageResponseDto {
    const attachments = message['attachments'] as Record<
      string,
      unknown
    > | null;
    return {
      id: message['id'] as string,
      conversationId: message['conversation_id'] as string,
      sender: { id: message['sender_id'] as string, displayName: undefined },
      content: message['content'] as string,
      contentType: (message['message_type'] as string) || 'text',
      attachmentUrl: attachments?.['url'] as string | null,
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
  ): Promise<void> {
    const participant = await this.prisma.conversation_participants.findFirst({
      where: {
        conversation_id: conversationId,
        user_id: userId,
        tenant_id: tenantId,
        left_at: null,
      },
    });

    if (!participant) {
      throw new DomainException(
        ErrorCode.OPERATION_NOT_PERMITTED,
        'You are not a participant of this conversation',
        { conversationId },
      );
    }
  }

  async getMessageTimestamp(messageId: string): Promise<Date> {
    const msg = await this.prisma.conversation_messages.findUnique({
      where: { id: messageId },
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

  async notifyConversationParticipants(
    conversationId: string,
    senderId: string,
    tenantId: string,
    content: string,
  ) {
    const participants = await this.prisma.conversation_participants.findMany({
      where: { conversation_id: conversationId, tenant_id: tenantId },
      select: { user_id: true },
      take: 100,
    });

    const recipientIds = participants
      .map((p) => p.user_id)
      .filter((id) => id !== senderId);
    const sender = await this.prisma.profiles.findUnique({
      where: { id: senderId },
      select: { full_name: true },
    });
    const preview =
      content.length > 50 ? content.slice(0, 50) + '...' : content;

    await Promise.allSettled(
      recipientIds.map((userId) =>
        this.notificationService.sendNotification({
          tenantId,
          userId,
          title: `New message from ${sender?.full_name || 'someone'}`,
          message: preview,
          type: 'info',
          channels: ['push'],
          data: { type: 'message', conversationId },
        }),
      ),
    );
  }
}
