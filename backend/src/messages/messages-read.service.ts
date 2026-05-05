import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  ConversationResponseDto,
  ConversationParticipantDto,
  MessageResponseDto,
} from './dto/message-response.dto';
import { MessagesConversationsService } from './messages-conversations.service';

@Injectable()
export class MessagesReadService {
  private readonly logger = new Logger(MessagesReadService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly conversationsService: MessagesConversationsService,
  ) {}

  async listConversations(
    userId: string,
    tenantId: string,
  ): Promise<ConversationResponseDto[]> {
    const participations = await this.prisma.conversation_participants.findMany(
      {
        where: { user_id: userId, tenant_id: tenantId, left_at: null },
        select: { conversation_id: true },
        take: 100,
      },
    );

    const conversationIds = participations.map((p) => p.conversation_id);
    if (conversationIds.length === 0) return [];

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
              displayName: undefined,
              role: p.role || 'member',
              joinedAt: (
                p.joined_at ||
                p.created_at ||
                new Date()
              ).toISOString(),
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

  async getConversation(
    conversationId: string,
    userId: string,
    tenantId: string,
  ): Promise<ConversationResponseDto> {
    await this.conversationsService.verifyParticipant(
      conversationId,
      userId,
      tenantId,
    );

    const conv = await this.prisma.conversations.findFirst({
      where: { id: conversationId, tenant_id: tenantId },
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
          displayName: undefined,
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

    if (!message) {
      throw new DomainException(
        ErrorCode.RESOURCE_NOT_FOUND,
        'Message not found in this conversation',
        { lastReadMessageId, conversationId },
      );
    }

    const readAt = message.created_at || new Date();

    await this.prisma.conversation_participants.updateMany({
      where: {
        conversation_id: conversationId,
        user_id: userId,
        tenant_id: tenantId,
      },
      data: { last_read_at: readAt },
    });

    this.logger.debug(
      `Marked read: conversation=${conversationId}, user=${userId}, upTo=${lastReadMessageId}`,
    );

    return { success: true, readAt: readAt.toISOString() };
  }

  private toMessageResponse(
    message: Record<string, unknown>,
  ): MessageResponseDto {
    return this.conversationsService.toMessageResponse(message);
  }
}
