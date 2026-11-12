import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  ConversationResponseDto,
  ConversationParticipantDto,
  MessageResponseDto,
  PaginatedConversationsResponseDto,
} from './dto/message-response.dto';
import { MessagesConversationsService } from './messages-conversations.service';
import type { ConversationListQueryDto } from './dto/conversation-list-query.dto';
import {
  countUnreadConversationMessages,
  listConversationPage,
} from './messages-conversation-list-page.helper';
import { visibleConversationHistoryWhere } from './message-visibility.helper';

@Injectable()
export class MessagesReadService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly conversationsService: MessagesConversationsService,
  ) {}

  async listConversations(
    userId: string,
    tenantId: string,
    query: ConversationListQueryDto = {},
  ): Promise<PaginatedConversationsResponseDto> {
    return listConversationPage(
      this.prisma,
      this.conversationsService,
      userId,
      tenantId,
      query,
    );
  }

  unreadCount(userId: string, tenantId: string) {
    return countUnreadConversationMessages(this.prisma, userId, tenantId);
  }

  async getConversation(
    conversationId: string,
    userId: string,
    tenantId: string,
  ): Promise<ConversationResponseDto> {
    await this.conversationsService.verifyCurrentReader(
      conversationId,
      userId,
      tenantId,
    );
    // FR-001: the last message and unread count use the same visibility as history.
    const visible = await visibleConversationHistoryWhere(
      this.prisma,
      tenantId,
      conversationId,
      userId,
    );

    const conv = await this.prisma.conversations.findFirst({
      where: { id: conversationId, tenant_id: tenantId },
      include: {
        conversation_participants: {
          where: { left_at: null },
          include: {
            users: {
              include: {
                profiles: {
                  where: { tenant_id: tenantId },
                  select: { full_name: true },
                },
              },
            },
          },
        },
        conversation_messages: {
          where: { is_deleted: false, ...visible },
          orderBy: { created_at: 'desc' },
          take: 1,
          include: {
            users: {
              select: {
                id: true,
                profiles: {
                  where: { tenant_id: tenantId },
                  select: { full_name: true },
                },
              },
            },
          },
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
        AND: [visible],
        ...(lastReadAt ? { created_at: { gt: lastReadAt } } : {}),
      },
    });

    const lastMsg =
      conv.conversation_messages.length > 0
        ? await this.toMessageResponse(conv.conversation_messages[0], tenantId)
        : null;

    return {
      id: conv.id,
      type: conv.type || 'direct',
      title: conv.title,
      participants: conv.conversation_participants.map(
        (p): ConversationParticipantDto => ({
          userId: p.user_id,
          displayName: p.users?.profiles?.full_name ?? undefined,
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

  private async toMessageResponse(
    message: Record<string, unknown>,
    tenantId: string,
  ): Promise<MessageResponseDto> {
    return this.conversationsService.toMessageResponse(message, tenantId);
  }
}
