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
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { MessagesService } from './messages.service';
import { CommMessageStatsResponseDto } from './dto/comm-message-stats.dto';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { SkipRoles } from '../auth/skip-roles.decorator';
import { requireTenantId } from '../common/require-tenant-id';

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
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('communication/messages')
@UseGuards(SupabaseGuard, RolesGuard)
@SkipRoles() // Any authenticated user can update their own read-state
export class MessagesController {
  constructor(private readonly messagesService: MessagesService) {}

  /**
   * ROUTE ORDER IS LOAD-BEARING — this must stay above every ':id' route.
   *
   * Express (and therefore Nest) matches in registration order, so a ':id'
   * pattern registered first swallows the literal 'stats' segment. Both layers
   * of ordering matter here:
   *   1. within this class, 'stats' is declared before the ':id/...' handlers;
   *   2. across the module, MessagesController is listed BEFORE
   *      CommunicationMessagesReadController in communication.module.ts, which
   *      is what puts this handler ahead of that class's GET 'messages/:id'.
   * That GET 'messages/:id' is exactly what used to catch this request: its
   * ParseUUIDPipe rejected 'stats' with a 400, so the portal never even got a
   * clean 404 — the four dashboard KPI cards just showed 0 forever.
   */
  @Get('stats')
  @ApiOperation({
    summary: "Message counters for the authenticated user's own mailbox",
    description:
      'Tenant- and caller-scoped counts: sent, received (excluding deleted), ' +
      'unread, and total. Powers the portal messaging dashboard KPI cards.',
  })
  @ApiResponse({
    status: 200,
    description: 'Message counters',
    type: CommMessageStatsResponseDto,
  })
  @ApiResponse({ status: 403, description: 'Caller has no tenant context' })
  getStats(
    @Request() req: AuthenticatedRequest,
  ): Promise<CommMessageStatsResponseDto> {
    const tenantId = requireTenantId(req.user.tenant_id);
    return this.messagesService.getStats(req.user.sub, tenantId);
  }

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
    const tenantId = requireTenantId(req.user.tenant_id);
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
    const tenantId = requireTenantId(req.user.tenant_id);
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
    const tenantId = requireTenantId(req.user.tenant_id);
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
    const tenantId = requireTenantId(req.user.tenant_id);
    return this.messagesService.getThread(id, req.user.sub, tenantId);
  }
}
