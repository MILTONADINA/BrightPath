import {
  Controller,
  Get,
  Post,
  Body,
  Query,
  UseGuards,
  Request,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiResponse,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { GuardianThreadGuard } from './guardian-thread.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { SkipRoles } from '../auth/skip-roles.decorator';
import { ApiSyncReplayIdentity } from '../auth/sync-replay.decorator';
import { MessagesService } from './messages.service';
import { CreateMessageDto } from './dto/create-message.dto';
import { MessagesQueryDto } from './dto/messages-query.dto';
import {
  MessageResponseDto,
  PaginatedMessagesResponseDto,
} from './dto/message-response.dto';
import { requireTenantId } from '../common/require-tenant-id';
import { ReplayedThrough } from '../common/interceptors/idempotency.interceptor';
import { messageReplayView } from './message-replay-view.helper';

interface AuthenticatedRequest {
  user: {
    sub: string;
    tenant_id?: string;
  };
}

@ApiTags('Real-Time Messages')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('messages')
@UseGuards(SupabaseGuard, RolesGuard)
@SkipRoles() // Any authenticated user can use messaging
export class RealTimeMessagesController {
  constructor(private readonly messagesService: MessagesService) {}

  @Post()
  @ApiSyncReplayIdentity()
  @Throttle({ long: { limit: 100, ttl: 86400000 } }) // 100 messages/day/user
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary: 'Send a message',
    description:
      'Send a message to a conversation. Idempotent by clientMessageId — ' +
      'if a message with the same clientMessageId already exists, the existing message is returned.',
  })
  @ApiResponse({
    status: 201,
    description: 'Message sent',
    type: MessageResponseDto,
  })
  @ApiResponse({
    status: 403,
    description: 'Not a participant of the conversation',
  })
  @ApiResponse({ status: 404, description: 'Conversation not found' })
  @ReplayedThrough(messageReplayView)
  async sendMessage(
    @Body() dto: CreateMessageDto,
    @Request() req: AuthenticatedRequest,
  ): Promise<MessageResponseDto> {
    const tenantId = requireTenantId(req.user.tenant_id);
    return this.messagesService.sendMessage(dto, req.user.sub, tenantId);
  }

  @Get()
  @UseGuards(GuardianThreadGuard)
  @Throttle({ long: { limit: 500, ttl: 3600000 } }) // 500 reads/hour/user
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
  @ApiResponse({
    status: 403,
    description: 'Not a participant of the conversation',
  })
  async listMessages(
    @Query() query: MessagesQueryDto,
    @Request() req: AuthenticatedRequest,
  ): Promise<PaginatedMessagesResponseDto> {
    const tenantId = requireTenantId(req.user.tenant_id);
    return this.messagesService.listMessages(query, req.user.sub, tenantId);
  }
}
