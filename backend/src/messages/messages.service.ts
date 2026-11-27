import { Injectable } from '@nestjs/common';
import { CreateMessageDto } from './dto/create-message.dto';
import { MessagesQueryDto } from './dto/messages-query.dto';
import {
  MessageResponseDto,
  ConversationResponseDto,
  PaginatedMessagesResponseDto,
  PaginatedConversationsResponseDto,
} from './dto/message-response.dto';
import { MessagesConversationsService } from './messages-conversations.service';
import { MessagesSendService } from './messages-send.service';
import { MessagesReadService } from './messages-read.service';
import { MessagesMarkReadService } from './messages-mark-read.service';
import type { ConversationListQueryDto } from './dto/conversation-list-query.dto';

@Injectable()
export class MessagesService {
  constructor(
    private readonly conversationsService: MessagesConversationsService,
    private readonly sendService: MessagesSendService,
    private readonly readService: MessagesReadService,
    private readonly markReadService: MessagesMarkReadService,
  ) {}

  sendMessage(
    dto: CreateMessageDto,
    senderId: string,
    tenantId: string,
  ): Promise<MessageResponseDto> {
    return this.sendService.sendMessage(dto, senderId, tenantId);
  }

  listMessages(
    query: MessagesQueryDto,
    userId: string,
    tenantId: string,
  ): Promise<PaginatedMessagesResponseDto> {
    return this.conversationsService.listMessages(query, userId, tenantId);
  }

  listConversations(
    userId: string,
    tenantId: string,
    query: ConversationListQueryDto = {},
  ): Promise<PaginatedConversationsResponseDto> {
    return this.readService.listConversations(userId, tenantId, query);
  }

  unreadConversationCount(userId: string, tenantId: string) {
    return this.readService.unreadCount(userId, tenantId);
  }

  getConversation(
    conversationId: string,
    userId: string,
    tenantId: string,
  ): Promise<ConversationResponseDto> {
    return this.readService.getConversation(conversationId, userId, tenantId);
  }

  markAsRead(
    conversationId: string,
    lastReadMessageId: string,
    userId: string,
    tenantId: string,
  ): Promise<{ success: boolean; readAt: string }> {
    return this.markReadService.markAsRead(
      conversationId,
      lastReadMessageId,
      userId,
      tenantId,
    );
  }
}
