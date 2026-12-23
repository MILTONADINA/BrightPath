import { Injectable, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { NotificationService } from '../notifications/notification.service';
import { CreateMessageDto } from './dto/create-message.dto';
import { MessageResponseDto } from './dto/message-response.dto';
import { MessagesConversationsService } from './messages-conversations.service';
import {
  durableMessageAttachments,
  linkMessageAttachment,
} from './messages-attachment.helper';
import { sanitizeMessageForHistory } from './conversation-message-sanitizer.helper';
import {
  notifyConversationRecipients,
  recordBlockSuppressions,
} from './messages-send-suppression.helper';
import { messageView } from './message-restricted-view.helper';
import { ConversationSendPolicyService } from './conversation-send-policy.service';

@Injectable()
export class MessagesSendService {
  private readonly logger = new Logger(MessagesSendService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly notificationService: NotificationService,
    private readonly conversationsService: MessagesConversationsService,
    private readonly sendPolicy: ConversationSendPolicyService,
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
        return this.storedView(existing, tenantId);
      }
    }

    // INV-AUTHZ-014: every route converges here before a new message insert.
    // Conversation membership is delivery intent, not recipient authority.
    // FR-001 / US-09.1: a block suppresses delivery to that recipient only; the
    // group's send proceeds and each suppression is recorded with the message.
    const suppressed = await this.sendPolicy.assertCanSend(
      dto.conversationId,
      senderId,
      tenantId,
    );

    // FR-025 (BP-COMMS-SMS-DISCLOSURE-001 family, features/feature-09): rich
    // content passes the versioned sanitizer before it is stored or fanned out.
    const content = sanitizeMessageForHistory(dto.content);
    const { stored: attachments, link } = await durableMessageAttachments(
      this.prisma,
      dto,
      dto.clientMessageId,
      tenantId,
      senderId,
    );

    let message;
    try {
      message = await this.prisma.$transaction(async (tx) => {
        const msg = await tx.conversation_messages.create({
          data: {
            tenant_id: tenantId,
            conversation_id: dto.conversationId,
            sender_id: senderId,
            content,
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

        // BP-FILE-ATTACH-001: one object links to this one message, or nothing commits.
        await linkMessageAttachment(tx, link, msg.id);
        await tx.conversations.update({
          where: { id: dto.conversationId },
          data: { last_message_at: new Date(), updated_at: new Date() },
        });

        await recordBlockSuppressions(tx, {
          tenantId,
          conversationId: dto.conversationId,
          messageId: msg.id,
          recipientIds: suppressed,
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
          return this.storedView(existing, tenantId);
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
      content,
      suppressed,
    ).catch((e) =>
      this.logger.warn(`Message notification failed (non-fatal): ${e}`),
    );

    const response = await this.conversationsService.toMessageResponse(
      message,
      tenantId,
    );
    return response;
  }

  /** FR-006: a replayed send answers as history would show the message now. */
  private storedView(row: Parameters<typeof messageView>[2], tenant: string) {
    return messageView(this.prisma, this.conversationsService, row, tenant);
  }

  async notifyConversationParticipants(
    conversationId: string,
    senderId: string,
    tenantId: string,
    content: string,
    suppressedRecipientIds: ReadonlySet<string> = new Set(),
  ) {
    await notifyConversationRecipients(
      this.prisma,
      this.notificationService,
      { conversationId, senderId, tenantId, content },
      suppressedRecipientIds,
    );
  }
}
