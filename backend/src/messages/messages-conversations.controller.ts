import {
  Controller,
  Get,
  Patch,
  Body,
  Param,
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
import { UpdateReadReceiptDto } from './dto/update-read-receipt.dto';
import {
  ConversationResponseDto,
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
@SkipRoles()
export class MessagesConversationsController {
  constructor(private readonly messagesService: MessagesService) {}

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
