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
import { notifyConversationRecipients } from './messages-send-suppression.helper';
import { recordSuppressedDelivery } from './conversation-send-membership-delivery.helper';
import { ConversationSendPolicyService } from './conversation-send-policy.service';
import { insertUnderSendAuthority } from './conversation-send-membership.helper';
import {
  loadCoveredRecipients,
  pushOnlyTo,
} from './conversation-send-membership-audience.helper';
import {
  findStoredSend,
  replayedSendResponse,
} from './conversation-send-membership-replay.helper';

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
    const scope = {
      conversationId: dto.conversationId,
      senderId,
      tenantId,
    };

    // Looked up before the membership check: a stored intent is answered even
    // after the sender left. R70-02: keyed on clientMessageId, never content.
    if (dto.clientMessageId) {
      const existing = await findStoredSend(this.prisma, scope, {
        attachments: {
          path: ['clientMessageId'],
          equals: dto.clientMessageId,
        },
      });

      if (existing) {
        this.logger.debug(
          `Idempotent message hit: clientMessageId=${dto.clientMessageId}`,
        );
        return replayedSendResponse(
          this.prisma,
          this.conversationsService,
          existing,
          scope,
        );
      }
    }

    await this.conversationsService.verifyParticipant(
      dto.conversationId,
      senderId,
      tenantId,
    );

    // INV-AUTHZ-014: every route converges here before a new message insert.
    // Conversation membership is delivery intent, not recipient authority.
    // FR-001 / US-09.1: a block suppresses delivery to that recipient only; the
    // group's send proceeds and each suppression is recorded with the message.
    // This early answer can be stale by the insert, which re-decides it.
    const covered = await loadCoveredRecipients(this.prisma, scope);
    await this.sendPolicy.assertCanSend(dto.conversationId, senderId, tenantId);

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
    let suppressed: ReadonlySet<string> = new Set();
    try {
      message = await this.prisma.$transaction(async (tx) => {
        // FR-029: removal, joiners, restriction and block are re-decided here.
        const authority = { ...scope, covered };
        const sent = await insertUnderSendAuthority(tx, authority, () =>
          tx.conversation_messages.create({
            data: {
              tenant_id: tenantId,
              conversation_id: dto.conversationId,
              sender_id: senderId,
              content,
              message_type: dto.contentType || 'text',
              reply_to_id: dto.replyToId || null,
              attachments: attachments as Prisma.InputJsonValue,
              // Real idempotency key (also mirrored in attachments). The DB
              // partial-unique index on (conversation_id, sender_id,
              // client_message_id) makes the ATOMIC guarantee the lookup above
              // cannot: of two concurrent offline replays only one row
              // persists, and the loser hits P2002, caught below.
              client_message_id: dto.clientMessageId || null,
            },
            include: { users: true },
          }),
        );
        const msg = sent.inserted;
        suppressed = sent.suppressed;

        // BP-FILE-ATTACH-001: one object links to this one message, or nothing commits.
        await linkMessageAttachment(tx, link, msg.id);
        await tx.conversations.update({
          where: { id: dto.conversationId },
          data: { last_message_at: new Date(), updated_at: new Date() },
        });

        await recordSuppressedDelivery(tx, {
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
        const existing = await findStoredSend(this.prisma, scope, {
          client_message_id: dto.clientMessageId,
        });
        if (existing) {
          this.logger.debug(
            `Idempotent message race resolved: clientMessageId=${dto.clientMessageId}`,
          );
          return replayedSendResponse(
            this.prisma,
            this.conversationsService,
            existing,
            scope,
          );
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
      message.id,
      covered,
    ).catch((e) =>
      this.logger.warn(`Message notification failed (non-fatal): ${e}`),
    );

    return this.conversationsService.toMessageResponse(message, tenantId);
  }

  async notifyConversationParticipants(
    conversationId: string,
    senderId: string,
    tenantId: string,
    content: string,
    suppressedRecipientIds: ReadonlySet<string> = new Set(),
    messageId?: string,
    covered?: ReadonlySet<string>,
  ) {
    await notifyConversationRecipients(
      this.prisma,
      pushOnlyTo(this.notificationService, covered),
      { conversationId, senderId, tenantId, content, messageId },
      suppressedRecipientIds,
    );
  }
}
