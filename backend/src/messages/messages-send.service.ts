import { Injectable, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { NotificationService } from '../notifications/notification.service';
import { CreateMessageDto } from './dto/create-message.dto';
import { MessageResponseDto } from './dto/message-response.dto';
import { MessagesConversationsService } from './messages-conversations.service';

// Message write/notify path extracted from MessagesConversationsService for
// Q-10. sendMessage performs the idempotent create + conversation bump, then
// fires the (non-fatal) participant notification via its private
// notifyConversationParticipants. Sibling of MessagesReadService /
// MessagesMarkReadService — like them, it injects MessagesConversationsService
// for the shared participant guard (verifyParticipant) and the shared message
// mapper (toMessageResponse).

@Injectable()
export class MessagesSendService {
  private readonly logger = new Logger(MessagesSendService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly notificationService: NotificationService,
    private readonly conversationsService: MessagesConversationsService,
  ) {}

  async sendMessage(
    dto: CreateMessageDto,
    senderId: string,
    tenantId: string,
  ): Promise<MessageResponseDto> {
    await this.conversationsService.verifyParticipant(
      dto.conversationId,
      senderId,
      tenantId,
    );

    if (dto.clientMessageId) {
      // R70-02: dedup on the actual clientMessageId (stored in the attachments
      // JSON), NOT on message content — the old `content: dto.content` match
      // mis-fired across distinct same-text messages and missed the real key.
      // NOTE: this is still a TOCTOU read-then-create. The durable atomic fix is
      // a real `client_message_id` column + @@unique(conversation_id,
      // client_message_id) with a P2002 catch (owner migration — see register);
      // until then this at least keys dedup on the idempotency key.
      const existing = await this.prisma.conversation_messages.findFirst({
        where: {
          conversation_id: dto.conversationId,
          sender_id: senderId,
          tenant_id: tenantId,
          attachments: {
            path: ['clientMessageId'],
            equals: dto.clientMessageId,
          },
        },
        include: { users: true },
      });

      if (existing) {
        this.logger.debug(
          `Idempotent message hit: clientMessageId=${dto.clientMessageId}`,
        );
        return this.conversationsService.toMessageResponse(existing);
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

    return this.conversationsService.toMessageResponse(message);
  }

  async notifyConversationParticipants(
    conversationId: string,
    senderId: string,
    tenantId: string,
    content: string,
  ) {
    const participants = await this.prisma.conversation_participants.findMany({
      where: {
        conversation_id: conversationId,
        tenant_id: tenantId,
        left_at: null,
      },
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
