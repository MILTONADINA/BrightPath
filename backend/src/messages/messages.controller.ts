import {
  Controller,
  Get,
  Post,
  Patch,
  Body,
  Param,
  Query,
  UseGuards,
  Request,
  ParseUUIDPipe,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiResponse,
  ApiParam,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { SkipRoles } from '../auth/skip-roles.decorator';
import { MessagesService } from './messages.service';
import { CreateMessageDto } from './dto/create-message.dto';
import { MessagesQueryDto } from './dto/messages-query.dto';
import { UpdateReadReceiptDto } from './dto/update-read-receipt.dto';
import {
  MessageResponseDto,
  ConversationResponseDto,
  PaginatedMessagesResponseDto,
} from './dto/message-response.dto';

interface AuthenticatedRequest {
  user: {
    sub: string;
    tenant_id?: string;
  };
}

@ApiTags('Real-Time Messages')
@ApiBearerAuth('supabase-jwt')
@Controller('messages')
@UseGuards(SupabaseGuard, RolesGuard)
@SkipRoles() // Any authenticated user can use messaging
export class RealTimeMessagesController {
  constructor(private readonly messagesService: MessagesService) {}

  @ApiOperation({ summary: 'Send message in conversation' })
  @ApiResponse({ status: 201, description: 'Send message in conversation' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  @Post()
  @Throttle({ default: { limit: 100, ttl: 86400000 } }) // 100 messages/day/user
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary: 'Send a message',
    description:
      'Send a message to a conversation. Idempotent by clientMessageId — ' +
      'if a message with the same clientMessageId already exists, the existing message is returned.',
  })
  @ApiResponse({ status: 201, description: 'Message sent', type: MessageResponseDto })
  @ApiResponse({ status: 403, description: 'Not a participant of the conversation' })
  @ApiResponse({ status: 404, description: 'Conversation not found' })
  async sendMessage(
    @Body() dto: CreateMessageDto,
    @Request() req: AuthenticatedRequest,
  ): Promise<MessageResponseDto> {
    const tenantId = req.user.tenant_id ?? '';
    return this.messagesService.sendMessage(dto, req.user.sub, tenantId);
  }

  @Get()
  @Throttle({ default: { limit: 500, ttl: 3600000 } }) // 500 reads/hour/user
  @ApiOperation({
    summary: 'List messages for a conversation',
    description:
      'Returns messages in reverse chronological order with cursor-based pagination. ' +
      'Pass the `after` parameter with the last message ID to fetch older messages.',
  })
  @ApiResponse({
    status: 200,
    description: 'Paginated list of messages',
    type: PaginatedMessagesResponseDto,
  })
  @ApiResponse({ status: 403, description: 'Not a participant of the conversation' })
  async listMessages(
    @Query() query: MessagesQueryDto,
    @Request() req: AuthenticatedRequest,
  ): Promise<PaginatedMessagesResponseDto> {
    const tenantId = req.user.tenant_id ?? '';
    return this.messagesService.listMessages(query, req.user.sub, tenantId);
  }

  @Get('conversations')
  @ApiOperation({
    summary: "List user's conversations",
    description:
      'Returns all conversations the authenticated user participates in, ' +
      'ordered by most recent activity. Includes unread count and last message.',
  })
  @ApiResponse({
    status: 200,
    description: 'List of conversations',
    type: [ConversationResponseDto],
  })
  async listConversations(
    @Request() req: AuthenticatedRequest,
  ): Promise<ConversationResponseDto[]> {
    const tenantId = req.user.tenant_id ?? '';
    return this.messagesService.listConversations(req.user.sub, tenantId);
  }

  @Get('conversations/:id')
  @ApiOperation({
    summary: 'Get conversation details',
    description:
      'Returns conversation metadata, participants, last message, and unread count.',
  })
  @ApiParam({ name: 'id', description: 'Conversation ID', type: String })
  @ApiResponse({
    status: 200,
    description: 'Conversation details',
    type: ConversationResponseDto,
  })
  @ApiResponse({ status: 403, description: 'Not a participant' })
  @ApiResponse({ status: 404, description: 'Conversation not found' })
  async getConversation(
    @Param('id', ParseUUIDPipe) id: string,
    @Request() req: AuthenticatedRequest,
  ): Promise<ConversationResponseDto> {
    const tenantId = req.user.tenant_id ?? '';
    return this.messagesService.getConversation(id, req.user.sub, tenantId);
  }

  @Patch('conversations/:id/read')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Mark messages as read',
    description:
      'Updates the read cursor for the authenticated user in a conversation. ' +
      'All messages up to and including the specified message are marked as read.',
  })
  @ApiParam({ name: 'id', description: 'Conversation ID', type: String })
  @ApiResponse({
    status: 200,
    description: 'Read receipt updated',
    schema: {
      type: 'object',
      properties: {
        success: { type: 'boolean' },
        readAt: { type: 'string', format: 'date-time' },
      },
    },
  })
  @ApiResponse({ status: 403, description: 'Not a participant' })
  @ApiResponse({ status: 404, description: 'Message not found' })
  async markAsRead(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateReadReceiptDto,
    @Request() req: AuthenticatedRequest,
  ): Promise<{ success: boolean; readAt: string }> {
    const tenantId = req.user.tenant_id ?? '';
    return this.messagesService.markAsRead(
      id,
      dto.lastReadMessageId,
      req.user.sub,
      tenantId,
    );
  }
}
