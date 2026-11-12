import { ConflictException, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { MessageVersionsService } from './message-versions/message-versions.service';
import { MessagesConversationsService } from './messages-conversations.service';
import { MessagesSendService } from './messages-send.service';
import { filterParticipantsToTenant } from './participant-tenant-filter';
import { CreateMessageDto, ContentType } from './dto/create-message.dto';
import { MessageResponseDto } from './dto/message-response.dto';
import {
  CreateConversationDto,
  SendConversationMessageDto,
  EditConversationMessageDto,
  ConversationType,
} from './dto/conversation-crud.dto';
import { beforeMessageCursor } from './message-cursor.helper';
import {
  advanceConversationReadWatermark,
  createConversationWithArbitration,
} from './conversation-write-concurrency.helper';
import { ConversationSendPolicyService } from './conversation-send-policy.service';

/** Direct-messaging CRUD for `/conversations/*`. Tenant = caller JWT. */
@Injectable()
export class ConversationsCrudService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly conversations: MessagesConversationsService,
    private readonly sendService: MessagesSendService,
    private readonly sendPolicy: ConversationSendPolicyService,
    private readonly versions: MessageVersionsService,
  ) {}

  async createConversation(
    dto: CreateConversationDto,
    userId: string,
    tenantId: string,
  ): Promise<{ id: string; type: string; title: string | null }> {
    // Resolve the exact requested audience inside the caller tenant.
    const requestedOthers = [
      ...new Set(dto.participant_ids.filter((id) => id !== userId)),
    ];
    const others = await filterParticipantsToTenant(
      this.prisma,
      requestedOthers,
      tenantId,
    );
    const type = dto.type ?? ConversationType.DIRECT;
    if (
      others.length !== requestedOthers.length ||
      (type === ConversationType.DIRECT && others.length !== 1)
    ) {
      // Do not reveal which identifier disappeared or belongs elsewhere. The
      // queued intent remains recoverable instead of being acknowledged as a
      // materially narrowed self-only conversation.
      throw new ConflictException(
        'Conversation participants are no longer available',
      );
    }
    await this.sendPolicy.assertCanStartConversation(others, userId, tenantId);
    const memberIds = [...new Set([userId, ...others])];
    const conv = await createConversationWithArbitration(
      this.prisma,
      dto,
      userId,
      tenantId,
      memberIds,
    );
    return conv;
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
    return Promise.all(
      rows
        .reverse()
        .map((m) => this.conversations.toMessageResponse(m, tenantId)),
    );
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
      clientMessageId: dto.clientMessageId,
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
    await advanceConversationReadWatermark(
      this.prisma,
      conversationId,
      userId,
      tenantId,
      readAt,
    );
    return { success: true, readAt: readAt.toISOString() };
  }

  /** Legacy PATCH: routed to the append-only version path (FR-013). */
  async editMessage(
    messageId: string,
    dto: EditConversationMessageDto & { base_version?: number; intent_id?: string },
    userId: string,
    tenantId: string,
  ): Promise<MessageResponseDto> {
    const { message } = await this.versions.edit(
      messageId,
      { body: dto.content, baseVersion: dto.base_version, intentId: dto.intent_id },
      { id: userId, tenantId },
    );
    return this.conversations.toMessageResponse(message, tenantId);
  }

  /** Legacy DELETE: an idempotent retraction, never a destructive delete (FR-014). */
  async deleteMessage(
    messageId: string,
    userId: string,
    tenantId: string,
  ): Promise<{ success: boolean }> {
    await this.versions.retract(messageId, undefined, { id: userId, tenantId });
    return { success: true };
  }
}
