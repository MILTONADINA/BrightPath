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

    let message;
    try {
      message = await this.prisma.$transaction(async (tx) => {
        const msg = await tx.conversation_messages.create({
          data: {
            tenant_id: tenantId,
            conversation_id: dto.conversationId,
            sender_id: senderId,
            content: dto.content,
            message_type: dto.contentType || 'text',
            reply_to_id: dto.replyToId || null,
            attachments: attachments as Prisma.InputJsonValue,
            // Real idempotency key (also mirrored in attachments for the
            // fast-path dedup + legacy reads). The DB partial-unique index on
            // (conversation_id, sender_id, client_message_id) makes the ATOMIC
            // guarantee the findFirst above cannot (it is a non-atomic
            // read-then-create): two concurrent offline replays (foreground +
            // background sync isolate) can both pass the pre-check, but only one
            // row persists — the loser hits P2002, caught below.
            client_message_id: dto.clientMessageId || null,
          },
          include: { users: true },
        });

        await tx.conversations.update({
          where: { id: dto.conversationId },
          data: { last_message_at: new Date(), updated_at: new Date() },
        });

        return msg;
      });
    } catch (e) {
      // A concurrent replay won the race; return its already-persisted row so
      // the send is exactly-once (no duplicate delivered to the recipient).
      if (
        dto.clientMessageId &&
        e instanceof Prisma.PrismaClientKnownRequestError &&
        e.code === 'P2002'
      ) {
        const existing = await this.prisma.conversation_messages.findFirst({
          where: {
            conversation_id: dto.conversationId,
            sender_id: senderId,
            tenant_id: tenantId,
            client_message_id: dto.clientMessageId,
          },
          include: { users: true },
        });
        if (existing) {
          this.logger.debug(
            `Idempotent message race resolved: clientMessageId=${dto.clientMessageId}`,
          );
          return this.conversationsService.toMessageResponse(existing);
        }
      }
      throw e;
    }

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
    // R77: page the FULL active participant set (a class-wide conversation can
    // exceed 100) via keyset — a bare take:100 silently gave everyone past the
    // 100th no message notification.
    const recipientIds: string[] = [];
    let cursor: string | undefined;
    for (;;) {
      const batch = await this.prisma.conversation_participants.findMany({
        where: {
          conversation_id: conversationId,
          tenant_id: tenantId,
          left_at: null,
          ...(cursor ? { id: { gt: cursor } } : {}),
        },
        select: { id: true, user_id: true },
        orderBy: { id: 'asc' },
        take: 500,
      });
      if (!batch.length) break;
      for (const p of batch) {
        if (p.user_id !== senderId) recipientIds.push(p.user_id);
      }
      if (batch.length < 500) break;
      cursor = batch[batch.length - 1].id;
    }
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
