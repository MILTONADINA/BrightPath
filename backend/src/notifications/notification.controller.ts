import {
  Controller,
  Get,
  Post,
  Delete,
  Param,
  Query,
  UseGuards,
  ParseUUIDPipe,
  HttpCode,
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
// The records service, not the delivery facade: every route here only reads or
// marks the caller's rows, and the facade's imports reach offset-paged code.
import { NotificationRecordsService } from './notification-records.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { SkipRoles } from '../auth/skip-roles.decorator';
import { CurrentUser } from '../auth/current-user.decorator';
import { NotificationInboxQueryDto } from './dto/notification-inbox-query.dto';
import { requireTenantId } from '../common/require-tenant-id';
import { ProjectedResponse } from '../common/validation/response-projection';
import {
  NotificationInboxPageDto,
  NotificationReadReceiptDto,
  NotificationUnreadCountDto,
} from './dto/notification-inbox.dto';
import { toInboxPage } from './notification-inbox.helper';

interface AuthenticatedUser {
  sub: string;
  tenant_id?: string;
}

@ApiTags('Notifications')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('notifications')
@UseGuards(SupabaseGuard, RolesGuard)
export class NotificationController {
  constructor(
    private readonly notificationService: NotificationRecordsService,
  ) {}

  // ============ NOTIFICATIONS ============

  @Get('unread-count')
  @SkipRoles() // Any authenticated user can check their unread count
  @ApiOperation({ summary: 'Get count of unread notifications' })
  @ProjectedResponse(NotificationUnreadCountDto)
  async getUnreadCount(@CurrentUser() user: AuthenticatedUser) {
    const count = await this.notificationService.getUnreadCount(
      user.sub,
      requireTenantId(user.tenant_id),
    );
    return { count };
  }

  @Get()
  @SkipRoles() // Any authenticated user can list their own notifications
  @ApiOperation({ summary: 'List notifications for the current user' })
  @ProjectedResponse(NotificationInboxPageDto)
  async getNotifications(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: NotificationInboxQueryDto,
  ) {
    const page = await this.notificationService.getUserNotifications(
      user.sub,
      requireTenantId(user.tenant_id),
      {
        limit: query.limit ?? 25,
        unreadOnly: query.unreadOnly === 'true',
        after: query.after,
      },
    );
    return toInboxPage(page);
  }

  @Post(':id/read')
  @SkipRoles() // Any authenticated user can mark their own notifications
  @ApiOperation({ summary: 'Mark a single notification as read' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @HttpCode(200) // the released contract's status; a mark creates nothing
  @ProjectedResponse(NotificationReadReceiptDto)
  async markAsRead(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    const marked = await this.notificationService.markAsRead(
      id,
      user.sub,
      requireTenantId(user.tenant_id),
    );
    return { success: true, read: marked === true };
  }

  @Post('read-all')
  @SkipRoles() // Any authenticated user can mark all their notifications
  @ApiOperation({
    summary: 'Mark all notifications as read for the current user',
  })
  @ApiResponse({ status: 200, description: 'All notifications marked as read' })
  async markAllAsRead(@CurrentUser() user: AuthenticatedUser) {
    await this.notificationService.markAllAsRead(
      user.sub,
      requireTenantId(user.tenant_id),
    );
    return { success: true };
  }

  @Delete('read-all')
  @SkipRoles() // Any authenticated user can clear their own read notifications
  @ApiOperation({
    summary: 'Delete all read notifications for the current user',
  })
  @ApiResponse({ status: 200, description: 'Read notifications deleted' })
  async deleteAllRead(@CurrentUser() user: AuthenticatedUser) {
    await this.notificationService.deleteAllRead(
      user.sub,
      requireTenantId(user.tenant_id),
    );
    return { success: true };
  }

  @Delete(':id')
  @SkipRoles() // Any authenticated user can delete their own notifications
  @ApiOperation({ summary: 'Delete a notification' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Notification deleted' })
  async deleteNotification(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    await this.notificationService.deleteNotification(
      id,
      user.sub,
      requireTenantId(user.tenant_id),
    );
    return { success: true };
  }
}
