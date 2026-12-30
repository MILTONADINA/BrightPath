import {
  Controller,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  UseGuards,
  Request,
  ParseUUIDPipe,
  BadRequestException,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiParam,
  ApiBearerAuth,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { CommunicationService } from './communication.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { NamedGrantAdmits } from '../auth/named-grant-admits.helper';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import type { AuthenticatedRequest } from '../types/express';
import {
  CommCreateMessageDto,
  CommUpdateMessageDto,
} from './dto/comm-messages.dto';
import {
  CommCapabilityRouteGuard,
  CommSendPermission,
  CommSendPermissionGuard,
  RequireCommCapability,
} from './comm-send-permission.guard';
import { requireTenantId } from '../common/require-tenant-id';
import { requireActorId } from '../common/require-actor-id';

@ApiTags('Communication')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('communication')
@UseGuards(SupabaseGuard, RolesGuard)
export class CommunicationController {
  constructor(private readonly communicationService: CommunicationService) {}

  // ============ MESSAGES ============

  @Post('messages')
  @NamedGrantAdmits('communication.message.send')
  @UseGuards(CommSendPermissionGuard)
  @CommSendPermission({ kind: 'send', channel: 'in_app' })
  // F-017: STUDENT added so the prior @SkipRoles send reachability (any
  // authenticated user could send via the now-deleted shadow handler) is
  // preserved deliberately, not silently dropped.
  @Roles(
    UserRole.ADMIN,
    UserRole.PRINCIPAL,
    UserRole.TEACHER,
    UserRole.PARENT,
    UserRole.STUDENT,
    UserRole.HOD,
  )
  @ApiOperation({ summary: 'Send a direct message to another user' })
  @ApiResponse({ status: 201, description: 'Message sent' })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  @ApiResponse({ status: 404, description: 'Recipient not found' })
  async sendMessage(
    @Request() req: AuthenticatedRequest,
    @Body() dto: CommCreateMessageDto,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    const senderId = requireActorId(req.user?.sub || req.user?.userId);
    // R36-04: the service delivers via `recipients[]` (it writes a
    // message_recipients row per element). The single-recipient DTO carries
    // `recipient_id`, so map it into `recipients` — otherwise the message is
    // created with NO recipient row and is delivered to nobody.
    const { recipient_id, recipients, ...rest } = dto;
    const recipientIds = recipients?.length
      ? [...new Set(recipients)]
      : recipient_id
        ? [recipient_id]
        : [];
    if (recipientIds.length === 0) {
      throw new BadRequestException('At least one recipient is required');
    }
    return this.communicationService.sendMessage({
      ...rest,
      recipients: recipientIds,
      recipient_type: 'individual',
      tenant_id: tenantId,
      sender_id: senderId,
    });
  }

  @Patch('messages/:id')
  @NamedGrantAdmits('communication.message.send')
  // FR-024: editing a sent message is a send step.
  @UseGuards(CommCapabilityRouteGuard)
  @RequireCommCapability('communication.message.send')
  @Roles(
    UserRole.ADMIN,
    UserRole.PRINCIPAL,
    UserRole.TEACHER,
    UserRole.PARENT,
    UserRole.HOD,
  )
  @ApiOperation({ summary: 'Update a message (subject or body)' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Message updated' })
  async updateMessage(
    @Request() req: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CommUpdateMessageDto,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    const userId = requireActorId(req.user?.sub || req.user?.userId);
    return this.communicationService.updateMessage(id, dto, tenantId, userId);
  }

  @Delete('messages/:id')
  // Senders delete for all recipients; recipients delete only their own
  // delivery row. MessagesService enforces tenant-scoped participation.
  @Roles(
    UserRole.ADMIN,
    UserRole.PRINCIPAL,
    UserRole.TEACHER,
    UserRole.PARENT,
    UserRole.STUDENT,
    UserRole.HOD,
  )
  @ApiOperation({ summary: 'Delete a message' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Message deleted' })
  async deleteMessage(
    @Request() req: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    const userId = requireActorId(req.user?.sub || req.user?.userId);
    return this.communicationService.deleteMessage(id, tenantId, userId);
  }
}
