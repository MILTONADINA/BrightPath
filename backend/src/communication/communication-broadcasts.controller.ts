import {
  Controller,
  Get,
  Post,
  Body,
  UseGuards,
  Request,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { CommunicationService } from './communication.service';
import { PrincipalService } from '../principal/principal.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import type { AuthenticatedRequest } from '../types/express';
import { CommCreateBroadcastDto } from './dto/comm-broadcast.dto';
import { MarkNotificationsReadDto } from './dto/comm-notifications.dto';
import {
  CommSendPermission,
  CommSendPermissionGuard,
} from './comm-send-permission.guard';
import { requireTenantId } from '../common/require-tenant-id';
import { requireActorId } from '../common/require-actor-id';
import { ProjectedResponse } from '../common/validation/response-projection';
import { toCommNotificationList } from './comm-notification-list.helper';
import { CommNotificationListDto } from './dto/comm-notification-list.dto';

@ApiTags('Communication')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('communication')
@UseGuards(SupabaseGuard, RolesGuard)
export class CommunicationBroadcastsController {
  constructor(
    private readonly communicationService: CommunicationService,
    private readonly principalService: PrincipalService,
  ) {}

  // ============ NOTIFICATIONS ============

  @Get('notifications')
  @Roles(
    UserRole.ADMIN,
    UserRole.PRINCIPAL,
    UserRole.TEACHER,
    UserRole.PARENT,
    UserRole.STUDENT,
    UserRole.HOD,
  )
  @ApiOperation({ summary: 'Get notifications for the current user' })
  @ProjectedResponse(CommNotificationListDto, {
    description: 'Notification list',
  })
  async getNotifications(
    @Request() req: AuthenticatedRequest,
  ): Promise<CommNotificationListDto> {
    const userId = requireActorId(req.user?.sub || req.user?.userId);
    const tenantId = requireTenantId(req.user?.tenant_id);
    return toCommNotificationList(
      await this.communicationService.getNotifications(userId, tenantId),
    );
  }

  @Post('notifications/mark-read')
  @Roles(
    UserRole.ADMIN,
    UserRole.PRINCIPAL,
    UserRole.TEACHER,
    UserRole.PARENT,
    UserRole.STUDENT,
    UserRole.HOD,
  )
  @ApiOperation({ summary: 'Mark notifications as read' })
  @ApiResponse({ status: 200, description: 'Notifications marked as read' })
  async markNotificationsRead(
    @Request() req: AuthenticatedRequest,
    @Body() dto: MarkNotificationsReadDto,
  ) {
    const userId = requireActorId(req.user?.sub || req.user?.userId);
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.communicationService.markNotificationsRead(
      dto.ids,
      userId,
      tenantId,
    );
  }

  // ============ BROADCASTS ============

  @Post('broadcasts')
  @UseGuards(CommSendPermissionGuard)
  @CommSendPermission({ kind: 'broadcast', channel: 'in_app' })
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  // R66: a tenant-wide fan-out (push + in-app to every member) — tighten to the
  // same 5/60s as the sibling costly senders (sms/report-card-email), not just
  // the loose global 120/60s default.
  @Throttle({ long: { ttl: 60000, limit: 5 } })
  @ApiOperation({
    summary:
      'Send a broadcast message to a group (all parents, all teachers, etc.)',
  })
  @ApiResponse({ status: 201, description: 'Broadcast sent' })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  sendBroadcast(
    @Request() req: AuthenticatedRequest,
    @Body() dto: CommCreateBroadcastDto,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    const senderId = requireActorId(req.user?.sub || req.user?.userId);
    return this.communicationService.sendBroadcast({
      tenant_id: tenantId,
      sender_id: senderId,
      message: dto.message,
      recipient_type: dto.recipient_type,
      filter_ids: dto.filter_ids,
    });
  }

  @Get('broadcasts')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'List sent broadcasts' })
  @ApiResponse({ status: 200, description: 'Broadcast history' })
  async getBroadcasts(@Request() req: AuthenticatedRequest) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    const userId = requireActorId(req.user?.sub || req.user?.userId);
    return this.communicationService.getBroadcasts(tenantId, userId);
  }

  @Get('broadcast/recipient-counts')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({
    summary: 'Broadcast audience counts (all/parents/staff/students)',
  })
  @ApiResponse({ status: 200, description: 'Recipient bucket counts returned' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async recipientCounts(@Request() req: AuthenticatedRequest) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.principalService.broadcastRecipientCounts(tenantId);
  }
}
