import {
  Controller,
  Get,
  Post,
  Patch,
  Param,
  UseGuards,
  Request,
  ParseUUIDPipe,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiParam,
  ApiResponse,
} from '@nestjs/swagger';
import { MessagesService } from './messages.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { SkipRoles } from '../auth/skip-roles.decorator';

interface AuthenticatedRequest {
  user: {
    sub: string;
    tenant_id?: string;
  };
}

/**
 * MessagesController — inbox read-state and thread helpers only.
 *
 * F-017 dedup: the list (GET /communication/messages), single-read
 * (GET :id), send (POST) and delete (DELETE :id) handlers were removed from
 * here because they SHADOWED the validated, role-aware handlers in
 * CommunicationMessagesReadController (GET list/:id) and CommunicationController
 * (POST/DELETE). Those keepers enforce @Roles + pagination caps (@Max(100));
 * the @SkipRoles handlers here ignored all query params and the limit cap.
 * Only the non-overlapping read-state / thread routes remain.
 */
@ApiTags('Messages')
@ApiBearerAuth('supabase-jwt')
@Controller('communication/messages')
@UseGuards(SupabaseGuard, RolesGuard)
@SkipRoles() // Any authenticated user can update their own read-state
export class MessagesController {
  constructor(private readonly messagesService: MessagesService) {}

  @Patch(':id/read')
  @ApiOperation({
    summary: 'Mark a message as read for the authenticated user',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Message marked as read' })
  markAsRead(
    @Param('id', ParseUUIDPipe) id: string,
    @Request() req: AuthenticatedRequest,
  ) {
    const tenantId = req.user.tenant_id ?? '';
    return this.messagesService.markAsRead(id, req.user.sub, tenantId);
  }

  @Post(':id/read')
  @ApiOperation({
    summary: 'Mark a message as read (POST alias for inbox UI)',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 201, description: 'Message marked as read' })
  postMarkAsRead(
    @Param('id', ParseUUIDPipe) id: string,
    @Request() req: AuthenticatedRequest,
  ) {
    const tenantId = req.user.tenant_id ?? '';
    return this.messagesService.markAsRead(id, req.user.sub, tenantId);
  }

  @Post(':id/unread')
  @ApiOperation({ summary: 'Mark a message as unread for the current user' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 201, description: 'Message marked as unread' })
  markAsUnread(
    @Param('id', ParseUUIDPipe) id: string,
    @Request() req: AuthenticatedRequest,
  ) {
    const tenantId = req.user.tenant_id ?? '';
    return this.messagesService.markAsUnread(id, req.user.sub, tenantId);
  }

  @Get(':id/thread')
  @ApiOperation({
    summary: 'Get a message thread (original message + all replies)',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({
    status: 200,
    description: 'Message thread with root and replies',
  })
  getThread(
    @Param('id', ParseUUIDPipe) id: string,
    @Request() req: AuthenticatedRequest,
  ) {
    const tenantId = req.user.tenant_id ?? '';
    return this.messagesService.getThread(id, req.user.sub, tenantId);
  }
}
