import { Injectable } from '@nestjs/common';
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
  constructor(
    private readonly prisma: PrismaService,
    private readonly conversationsService: MessagesConversationsService,
  ) {}

  async listConversations(
    userId: string,
    tenantId: string,
  ): Promise<ConversationResponseDto[]> {
    const conversations = await this.prisma.conversations.findMany({
      // INV-TRUTH-004: cap the final active-conversation set; capping
      // participation rows first let archived memberships consume the page.
      where: {
        tenant_id: tenantId,
        is_archived: false,
        conversation_participants: {
          some: { tenant_id: tenantId, user_id: userId, left_at: null },
        },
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
      take: 100,
    });
    const conversationIds = conversations.map(
      (conversation) => conversation.id,
    );
    if (conversationIds.length === 0) return [];

    // Single grouped query instead of one count per conversation (BDB-6: the
    // old shape issued up to 100 COUNTs to render the messaging home screen).
    // The per-conversation last_read_at lives on the caller's participant row,
    // so the join expresses "unread for THIS user" in one round trip.
    const unreadRows = await this.prisma.$queryRaw<
      { conversation_id: string; unread: number }[]
    >`
      SELECT cm.conversation_id, COUNT(*)::int AS unread
      FROM conversation_messages cm
      JOIN conversation_participants cp
        ON cp.conversation_id = cm.conversation_id
       AND cp.user_id = ${userId}::uuid
       AND cp.left_at IS NULL
      WHERE cm.tenant_id = ${tenantId}::uuid
        AND cm.is_deleted = false
        AND cm.sender_id <> ${userId}::uuid
        AND cm.conversation_id = ANY(${conversationIds}::uuid[])
        AND (cp.last_read_at IS NULL OR cm.created_at > cp.last_read_at)
      GROUP BY cm.conversation_id
    `;
    const unreadByConversation = new Map(
      unreadRows.map((r) => [r.conversation_id, r.unread]),
    );

    return Promise.all(
      conversations.map(async (conv) => {
        {
          const unreadCount = unreadByConversation.get(conv.id) ?? 0;

          const lastMsg =
            conv.conversation_messages.length > 0
              ? await this.toMessageResponse(
                  conv.conversation_messages[0],
                  tenantId,
                )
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
        }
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
        ? await this.toMessageResponse(conv.conversation_messages[0], tenantId)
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

  private async toMessageResponse(
    message: Record<string, unknown>,
    tenantId: string,
  ): Promise<MessageResponseDto> {
    return this.conversationsService.toMessageResponse(message, tenantId);
  }
}
