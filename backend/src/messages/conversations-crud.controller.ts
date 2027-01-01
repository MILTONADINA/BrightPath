import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
  Request,
  ParseUUIDPipe,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiParam,
  ApiQuery,
  ApiResponse,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { GuardianThreadGuard } from './guardian-thread.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { SkipRoles } from '../auth/skip-roles.decorator';
import { ConversationsCrudService } from './conversations-crud.service';
import { MessageResponseDto } from './dto/message-response.dto';
import {
  CreateConversationDto,
  SendConversationMessageDto,
  EditConversationMessageDto,
} from './dto/conversation-crud.dto';
import { requireTenantId } from '../common/require-tenant-id';
import { ReplayedThrough } from '../common/interceptors/idempotency.interceptor';
import { messageReplayView } from './message-replay-view.helper';
import { ReplayedToParticipant } from '../communication/comm-participant-replay';
import { ReplayedSend } from './conversation-send-replay';
import * as Docs from './conversations-crud.controller.swagger';
import * as routes from './conversations-crud.controller.routes';
import type { AuthenticatedRequest } from './conversations-crud.controller.routes';
@ApiTags('Conversations')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('conversations')
@UseGuards(SupabaseGuard, RolesGuard)
@SkipRoles() // Any authenticated user can use direct messaging
export class ConversationsCrudController {
  constructor(private readonly crud: ConversationsCrudService) {}

  // Message-scoped routes first, so 'messages' is not matched as a :id param.

  @Patch('messages/:messageId')
  @ReplayedThrough(messageReplayView)
  @ApiOperation({ summary: 'Edit a message as a new version (sender only)' })
  @ApiParam({ name: 'messageId', format: 'uuid' })
  editMessage(
    @Param('messageId', ParseUUIDPipe) messageId: string,
    @Body() dto: EditConversationMessageDto,
    @Request() req: AuthenticatedRequest,
  ): Promise<MessageResponseDto> {
    return this.crud.editMessage(
      messageId,
      dto,
      req.user.sub,
      requireTenantId(req.user.tenant_id),
    );
  }

  @Delete('messages/:messageId')
  @ApiOperation(Docs.RETRACT_MESSAGE_OPERATION)
  @ApiParam({ name: 'messageId', format: 'uuid' })
  deleteMessage(
    @Param('messageId', ParseUUIDPipe) messageId: string,
    @Request() req: AuthenticatedRequest,
  ): Promise<{ success: boolean }> {
    return this.crud.deleteMessage(
      messageId,
      req.user.sub,
      requireTenantId(req.user.tenant_id),
    );
  }

  @Post()
  @ReplayedToParticipant()
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create a direct or group conversation' })
  @ApiResponse({ status: 201, description: 'Conversation created' })
  createConversation(
    @Body() dto: CreateConversationDto,
    @Request() req: AuthenticatedRequest,
  ) {
    return this.crud.createConversation(
      dto,
      req.user.sub,
      requireTenantId(req.user.tenant_id),
    );
  }

  @Get(':id/messages')
  @UseGuards(GuardianThreadGuard)
  @ApiOperation({ summary: 'List messages for a conversation (oldest-first)' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiQuery({ name: 'limit', required: false, type: Number, minimum: 1 })
  @ApiQuery({ name: 'before', required: false, type: String })
  listMessages(
    @Param('id', ParseUUIDPipe) id: string,
    @Query('limit') limit: string | undefined,
    @Query('before') before: string | undefined,
    @Request() req: AuthenticatedRequest,
  ): Promise<MessageResponseDto[]> {
    return routes.listMessages(this.crud, id, limit, before, req);
  }

  @Post(':id/messages')
  @ReplayedSend()
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Send a message to a conversation' })
  @ApiParam({ name: 'id', format: 'uuid' })
  sendMessage(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: SendConversationMessageDto,
    @Request() req: AuthenticatedRequest,
  ): Promise<MessageResponseDto> {
    return this.crud.sendMessage(
      { ...dto, conversation_id: id },
      req.user.sub,
      requireTenantId(req.user.tenant_id),
    );
  }

  @Post(':id/read')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Mark a conversation as read up to now' })
  @ApiParam({ name: 'id', format: 'uuid' })
  markRead(
    @Param('id', ParseUUIDPipe) id: string,
    @Request() req: AuthenticatedRequest,
  ) {
    return this.crud.markRead(
      id,
      req.user.sub,
      requireTenantId(req.user.tenant_id),
    );
  }
}
