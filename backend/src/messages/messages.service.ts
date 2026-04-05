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
  ConversationResponseDto,
  PaginatedMessagesResponseDto,
  ConversationParticipantDto,
} from './dto/message-response.dto';

@Injectable()
export class MessagesService {
  private readonly logger = new Logger(MessagesService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly notificationService: NotificationService,
  ) {}

  /**
   * Send a message to a conversation.
   * Idempotent by clientMessageId — if a message with the same clientMessageId
   * already exists for this sender, the existing message is returned.
   */
  async sendMessage(
    dto: CreateMessageDto,
    senderId: string,
    tenantId: string,
  ): Promise<MessageResponseDto> {
    // 1. Verify sender is a participant of the conversation
    await this.verifyParticipant(dto.conversationId, senderId, tenantId);

    // 2. Idempotency check — look for existing message with same clientMessageId
    if (dto.clientMessageId) {
      const existing = await this.prisma.conversation_messages.findFirst({
        where: {
          conversation_id: dto.conversationId,
          sender_id: senderId,
          tenant_id: tenantId,
          content: dto.content, // Match content too for safety
          // Use metadata JSON field to store clientMessageId since schema lacks dedicated column
        },
        include: { users: true },
      });

      // Check metadata for clientMessageId match
      if (existing) {
        const meta = existing.attachments as Record<string, unknown> | null;
        if (
          meta &&
          typeof meta === 'object' &&
          (meta as Record<string, unknown>)['clientMessageId'] === dto.clientMessageId
        ) {
          this.logger.debug(
            `Idempotent message hit: clientMessageId=${dto.clientMessageId}`,
          );
          return this.toMessageResponse(existing);
        }
      }
    }

    // 3. Create the message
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

      // Update conversation's last_message_at
      await tx.conversations.update({
        where: { id: dto.conversationId },
        data: { last_message_at: new Date(), updated_at: new Date() },
      });

      return msg;
    });

    this.logger.log(
      `Message sent: ${message.id} in conversation ${dto.conversationId} by ${senderId}`,
    );

    // Fire-and-forget: push notification to other conversation participants
    this.notifyConversationParticipants(dto.conversationId, senderId, tenantId, dto.content)
      .catch((e) => this.logger.warn(`Message notification failed (non-fatal): ${e}`));

    return this.toMessageResponse(message);
  }

  /**
   * List messages for a conversation with cursor-based pagination.
   * Returns messages in reverse chronological order (newest first).
   */
  async listMessages(
    query: MessagesQueryDto,
    userId: string,
    tenantId: string,
  ): Promise<PaginatedMessagesResponseDto> {
    const limit = query.limit || 50;

    // Verify user is participant
    await this.verifyParticipant(query.conversationId, userId, tenantId);

    // Build cursor condition
    const cursorCondition = query.after
      ? {
          created_at: {
            lt: await this.getMessageTimestamp(query.after),
          },
        }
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
      take: limit + 1, // Fetch one extra to determine hasMore
    });

    const hasMore = messages.length > limit;
    const pageMessages = hasMore ? messages.slice(0, limit) : messages;

    return {
      data: pageMessages.map((m) => this.toMessageResponse(m)),
      nextCursor: hasMore && pageMessages.length > 0
        ? pageMessages[pageMessages.length - 1].id
        : null,
      hasMore,
    };
  }

  /**
   * List all conversations for a user, ordered by last activity.
   */
  async listConversations(
    userId: string,
    tenantId: string,
  ): Promise<ConversationResponseDto[]> {
    // Find conversations where user is a participant
    const participations = await this.prisma.conversation_participants.findMany({
      where: {
        user_id: userId,
        tenant_id: tenantId,
        left_at: null, // Only active participations
      },
      select: { conversation_id: true },
      take: 100,
    });

    const conversationIds = participations.map((p) => p.conversation_id);

    if (conversationIds.length === 0) {
      return [];
    }

    const conversations = await this.prisma.conversations.findMany({
      where: {
        id: { in: conversationIds },
        tenant_id: tenantId,
        is_archived: false,
      },
      include: {
        conversation_participants: {
          where: { left_at: null },
          include: { users: true },
        },
        conversation_messages: {
          where: { is_deleted: false },
          orderBy: { created_at: 'desc' },
          take: 1,
          include: { users: true },
        },
      },
      orderBy: { last_message_at: { sort: 'desc', nulls: 'last' } },
    });

    // Calculate unread counts per conversation
    return Promise.all(
      conversations.map(async (conv) => {
        const participant = conv.conversation_participants.find(
          (p) => p.user_id === userId,
        );
        const lastReadAt = participant?.last_read_at;

        const unreadCount = await this.prisma.conversation_messages.count({
          where: {
            conversation_id: conv.id,
            tenant_id: tenantId,
            is_deleted: false,
            sender_id: { not: userId },
            ...(lastReadAt ? { created_at: { gt: lastReadAt } } : {}),
          },
        });

        const lastMsg =
          conv.conversation_messages.length > 0
            ? this.toMessageResponse(conv.conversation_messages[0])
            : null;

        return {
          id: conv.id,
          type: conv.type || 'direct',
          title: conv.title,
          participants: conv.conversation_participants.map(
            (p): ConversationParticipantDto => ({
              userId: p.user_id,
              displayName: p.users
                ? `${(p.users as Record<string, unknown>)['raw_user_meta_data'] ? 'User' : 'User'}`
                : undefined,
              role: p.role || 'member',
              joinedAt: (p.joined_at || p.created_at || new Date()).toISOString(),
            }),
          ),
          lastMessage: lastMsg,
          lastMessageAt: conv.last_message_at?.toISOString() || null,
          unreadCount,
          createdAt: (conv.created_at || new Date()).toISOString(),
        };
      }),
    );
  }

  /**
   * Get conversation details with participants.
   */
  async getConversation(
    conversationId: string,
    userId: string,
    tenantId: string,
  ): Promise<ConversationResponseDto> {
    // Verify user is participant
    await this.verifyParticipant(conversationId, userId, tenantId);

    const conv = await this.prisma.conversations.findFirst({
      where: {
        id: conversationId,
        tenant_id: tenantId,
      },
      include: {
        conversation_participants: {
          where: { left_at: null },
          include: { users: true },
        },
        conversation_messages: {
          where: { is_deleted: false },
          orderBy: { created_at: 'desc' },
          take: 1,
          include: { users: true },
        },
      },
    });

    if (!conv) {
      throw new DomainException(
        ErrorCode.RESOURCE_NOT_FOUND,
        'Conversation not found',
        { conversationId },
      );
    }

    const participant = conv.conversation_participants.find(
      (p) => p.user_id === userId,
    );
    const lastReadAt = participant?.last_read_at;

    const unreadCount = await this.prisma.conversation_messages.count({
      where: {
        conversation_id: conversationId,
        tenant_id: tenantId,
        is_deleted: false,
        sender_id: { not: userId },
        ...(lastReadAt ? { created_at: { gt: lastReadAt } } : {}),
      },
    });

    const lastMsg =
      conv.conversation_messages.length > 0
        ? this.toMessageResponse(conv.conversation_messages[0])
        : null;

    return {
      id: conv.id,
      type: conv.type || 'direct',
      title: conv.title,
      participants: conv.conversation_participants.map(
        (p): ConversationParticipantDto => ({
          userId: p.user_id,
          displayName: undefined, // Auth users don't have first_name/last_name directly
          role: p.role || 'member',
          joinedAt: (p.joined_at || p.created_at || new Date()).toISOString(),
        }),
      ),
      lastMessage: lastMsg,
      lastMessageAt: conv.last_message_at?.toISOString() || null,
      unreadCount,
      createdAt: (conv.created_at || new Date()).toISOString(),
    };
  }

  /**
   * Mark messages as read up to a given message ID.
   * Updates the participant's last_read_at timestamp.
   */
  async markAsRead(
    conversationId: string,
    lastReadMessageId: string,
    userId: string,
    tenantId: string,
  ): Promise<{ success: boolean; readAt: string }> {
    // Verify user is participant
    await this.verifyParticipant(conversationId, userId, tenantId);

    // Verify the message exists in this conversation
    const message = await this.prisma.conversation_messages.findFirst({
      where: {
        id: lastReadMessageId,
        conversation_id: conversationId,
        tenant_id: tenantId,
      },
    });

    if (!message) {
      throw new DomainException(
        ErrorCode.RESOURCE_NOT_FOUND,
        'Message not found in this conversation',
        { lastReadMessageId, conversationId },
      );
    }

    const readAt = message.created_at || new Date();

    // Update the participant's last_read_at
    await this.prisma.conversation_participants.updateMany({
      where: {
        conversation_id: conversationId,
        user_id: userId,
        tenant_id: tenantId,
      },
      data: {
        last_read_at: readAt,
      },
    });

    this.logger.debug(
      `Marked read: conversation=${conversationId}, user=${userId}, upTo=${lastReadMessageId}`,
    );

    return { success: true, readAt: readAt.toISOString() };
  }

  // ── Private helpers ──────────────────────────────────────────────────

  /**
   * Verify that a user is an active participant of a conversation.
   */
  private async verifyParticipant(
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

  /**
   * Get a message's created_at timestamp for cursor pagination.
   */
  private async getMessageTimestamp(messageId: string): Promise<Date> {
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

  /**
   * Map a Prisma conversation_messages row to the API response shape.
   */
  private toMessageResponse(message: Record<string, unknown>): MessageResponseDto {
    const attachments = message['attachments'] as Record<string, unknown> | null;

    return {
      id: message['id'] as string,
      conversationId: message['conversation_id'] as string,
      sender: {
        id: message['sender_id'] as string,
        displayName: undefined, // Resolved by caller if needed
      },
      content: message['content'] as string,
      contentType: (message['message_type'] as string) || 'text',
      attachmentUrl: attachments?.['url'] as string | null,
      clientMessageId: attachments?.['clientMessageId'] as string | null,
      replyToId: (message['reply_to_id'] as string) || null,
      isEdited: (message['is_edited'] as boolean) || false,
      createdAt: (
        (message['created_at'] as Date) || new Date()
      ).toISOString(),
      updatedAt: (message['updated_at'] as Date)?.toISOString(),
    };
  }

  /** Push notification to all other participants in a conversation */
  private async notifyConversationParticipants(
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

    const preview = content.length > 50 ? content.slice(0, 50) + '...' : content;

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
