import { Injectable, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { assertOwnConversationMessage } from './conversation-message-guard';
import { MessagesConversationsService } from './messages-conversations.service';
import { MessagesSendService } from './messages-send.service';
import { filterParticipantsToTenant } from './participant-tenant-filter';
import { CreateMessageDto, ContentType } from './dto/create-message.dto';
import { MessageResponseDto } from './dto/message-response.dto';
import {
  CreateConversationDto,
  SendConversationMessageDto,
  EditConversationMessageDto,
} from './dto/conversation-crud.dto';

/**
 * Direct-messaging CRUD for the portal's `/conversations/*` surface. Backed by
 * the conversations / conversation_participants / conversation_messages models.
 * Tenant is always the caller's JWT tenant; every read/write is participant- and
 * tenant-scoped on top of RLS. Reuses MessagesSendService for the idempotent
 * send + notify path and MessagesConversationsService for the participant guard
 * and the shared message mapper.
 */
@Injectable()
export class ConversationsCrudService {
  private readonly logger = new Logger(ConversationsCrudService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly conversations: MessagesConversationsService,
    private readonly sendService: MessagesSendService,
  ) {}

  async createConversation(
    dto: CreateConversationDto,
    userId: string,
    tenantId: string,
  ): Promise<{ id: string; type: string; title: string | null }> {
    // IDOR guard: drop any supplied participant id that doesn't belong to the
    // caller's tenant, then always include the creator. We never stamp a
    // foreign-tenant user into a conversation we mark with the caller's tenant.
    const others = await filterParticipantsToTenant(
      this.prisma,
      dto.participant_ids.filter((id) => id !== userId),
      tenantId,
    );
    const memberIds = [...new Set([userId, ...others])];
    const conv = await this.prisma.$transaction(async (tx) => {
      const created = await tx.conversations.create({
        data: {
          tenant_id: tenantId,
          type: dto.type,
          title: dto.name ?? null,
          created_by: userId,
          last_message_at: new Date(),
        },
      });
      await tx.conversation_participants.createMany({
        data: memberIds.map((id) => ({
          tenant_id: tenantId,
          conversation_id: created.id,
          user_id: id,
          role: id === userId ? 'admin' : 'member',
        })),
        skipDuplicates: true,
      });
      return created;
    });
    this.logger.log(`Conversation ${conv.id} created by ${userId}`);
    return { id: conv.id, type: conv.type ?? 'direct', title: conv.title };
  }

  listMessages(
    conversationId: string,
    userId: string,
    tenantId: string,
    limit: number,
    before?: string,
  ): Promise<MessageResponseDto[]> {
    return this.queryMessages(conversationId, userId, tenantId, limit, before);
  }

  private async queryMessages(
    conversationId: string,
    userId: string,
    tenantId: string,
    limit: number,
    before?: string,
  ): Promise<MessageResponseDto[]> {
    await this.conversations.verifyParticipant(
      conversationId,
      userId,
      tenantId,
    );
    const beforeCondition = before
      ? {
          created_at: {
            lt: await this.conversations.getMessageTimestamp(before),
          },
        }
      : {};
    const rows = await this.prisma.conversation_messages.findMany({
      where: {
        conversation_id: conversationId,
        tenant_id: tenantId,
        is_deleted: false,
        ...beforeCondition,
      },
      orderBy: { created_at: 'desc' },
      take: Math.min(limit, 100),
      include: { users: true },
    });
    // Oldest-first for rendering, matching the portal's chat view expectations.
    return rows.reverse().map((m) => this.conversations.toMessageResponse(m));
  }

  sendMessage(
    dto: SendConversationMessageDto,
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
      clientMessageId: `${senderId}:${Date.now()}`,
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
    await this.prisma.conversation_participants.updateMany({
      where: {
        conversation_id: conversationId,
        user_id: userId,
        tenant_id: tenantId,
      },
      data: { last_read_at: readAt },
    });
    return { success: true, readAt: readAt.toISOString() };
  }

  async editMessage(
    messageId: string,
    dto: EditConversationMessageDto,
    userId: string,
    tenantId: string,
  ): Promise<MessageResponseDto> {
    const msg = await assertOwnConversationMessage(
      this.prisma,
      messageId,
      userId,
      tenantId,
    );
    const attachments = (msg.attachments as Prisma.JsonObject | null) ?? {};
    const updated = await this.prisma.conversation_messages.update({
      where: { id: messageId },
      data: {
        content: dto.content,
        is_edited: true,
        updated_at: new Date(),
        attachments,
      },
      include: { users: true },
    });
    return this.conversations.toMessageResponse(updated);
  }

  async deleteMessage(
    messageId: string,
    userId: string,
    tenantId: string,
  ): Promise<{ success: boolean }> {
    await assertOwnConversationMessage(
      this.prisma,
      messageId,
      userId,
      tenantId,
    );
    await this.prisma.conversation_messages.update({
      where: { id: messageId },
      data: { is_deleted: true, updated_at: new Date() },
    });
    return { success: true };
  }
}
