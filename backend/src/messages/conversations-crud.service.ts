import { Injectable, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { assertOwnConversationMessage } from './conversation-message-guard';
import { MessagesConversationsService } from './messages-conversations.service';
import { MessagesSendService } from './messages-send.service';
import { filterParticipantsToTenant } from './participant-tenant-filter';
import { existingDirectConv } from './conversation-dedup.helper';
import { CreateMessageDto, ContentType } from './dto/create-message.dto';
import { MessageResponseDto } from './dto/message-response.dto';
import {
  CreateConversationDto,
  ConversationType,
  SendConversationMessageDto,
  EditConversationMessageDto,
} from './dto/conversation-crud.dto';
import { beforeMessageCursor } from './message-cursor.helper';

/** Direct-messaging CRUD for `/conversations/*`. Tenant = caller JWT. */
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
    // IDOR guard: drop participant ids outside the caller's tenant; keep creator.
    const others = await filterParticipantsToTenant(
      this.prisma,
      dto.participant_ids.filter((id) => id !== userId),
      tenantId,
    );
    const memberIds = [...new Set([userId, ...others])];
    if (dto.type === ConversationType.DIRECT) {
      const dup = await existingDirectConv(this.prisma, memberIds, tenantId);
      if (dup) return dup;
    }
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
    // R69: compound (created_at desc, id desc) cursor so rows sharing the
    // boundary timestamp aren't dropped between pages (see message-cursor.helper).
    const beforeTs = before
      ? await this.conversations.getMessageTimestamp(
          before,
          conversationId,
          tenantId,
        )
      : null;
    const rows = await this.prisma.conversation_messages.findMany({
      where: {
        conversation_id: conversationId,
        tenant_id: tenantId,
        is_deleted: false,
        ...beforeMessageCursor(before, beforeTs),
      },
      orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
      take: Math.min(limit, 100),
      include: { users: true },
    });
    // Oldest-first for rendering, matching the portal's chat view expectations.
    return rows.reverse().map((m) => this.conversations.toMessageResponse(m));
  }

  sendMessage(
    dto: SendConversationMessageDto & { conversation_id: string },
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
