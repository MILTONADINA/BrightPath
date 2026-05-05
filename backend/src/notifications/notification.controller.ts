import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Param,
  Query,
  Body,
  UseGuards,
  ParseUUIDPipe,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiParam,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { NotificationService } from './notification.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { SkipRoles } from '../auth/skip-roles.decorator';
import { CurrentUser } from '../auth/current-user.decorator';
import { UpdateNotificationPreferencesDto } from './dto/update-notification-preferences.dto';
import { NotificationsQueryDto } from './dto/notifications.dto';
import { PaginationQueryDto } from '../common/dto/pagination.dto';

interface AuthenticatedUser {
  sub: string;
  tenant_id?: string;
}

@ApiTags('Notifications')
@ApiBearerAuth('supabase-jwt')
@Controller('notifications')
@UseGuards(SupabaseGuard, RolesGuard)
export class NotificationController {
  constructor(private readonly notificationService: NotificationService) {}

  // ============ PREFERENCES ============

  @Get('preferences')
  @SkipRoles() // Any authenticated user can view their own preferences
  @ApiOperation({ summary: "Get current user's notification preferences" })
  @ApiResponse({
    status: 200,
    description: 'Notification channel and type preferences',
  })
  async getMyPreferences(@CurrentUser() user: AuthenticatedUser) {
    return this.notificationService.getPreferences(user.sub, user.tenant_id);
  }

  @Patch('preferences')
  @SkipRoles() // Any authenticated user can update their own preferences
  @ApiOperation({
    summary: 'Update notification preferences (channels and types)',
  })
  @ApiResponse({ status: 200, description: 'Preferences updated' })
  async updateMyPreferences(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UpdateNotificationPreferencesDto,
  ) {
    return this.notificationService.updatePreferences(
      user.sub,
      dto,
      user.tenant_id,
    );
  }

  // ============ NOTIFICATIONS ============

  @Get('unread-count')
  @SkipRoles() // Any authenticated user can check their unread count
  @ApiOperation({ summary: 'Get count of unread notifications' })
  @ApiResponse({
    status: 200,
    description: 'Unread count',
    schema: { properties: { count: { type: 'number' } } },
  })
  async getUnreadCount(@CurrentUser() user: AuthenticatedUser) {
    const count = await this.notificationService.getUnreadCount(
      user.sub,
      user.tenant_id ?? '',
    );
    return { count };
  }

  @Get()
  @SkipRoles() // Any authenticated user can list their own notifications
  @ApiOperation({ summary: 'List notifications for the current user' })
  @ApiResponse({ status: 200, description: 'Notification list' })
  async getNotifications(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: NotificationsQueryDto,
    @Query() pagination: PaginationQueryDto,
  ) {
    return this.notificationService.getUserNotifications(
      user.sub,
      user.tenant_id ?? '',
      {
        limit: pagination.limit ?? query.limit ?? 25,
        unreadOnly: query.unreadOnly === 'true',
      },
    );
  }

  @Post(':id/read')
  @SkipRoles() // Any authenticated user can mark their own notifications
  @ApiOperation({ summary: 'Mark a single notification as read' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Notification marked as read' })
  async markAsRead(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    await this.notificationService.markAsRead(
      id,
      user.sub,
      user.tenant_id ?? '',
    );
    return { success: true };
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
      user.tenant_id ?? '',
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
      user.tenant_id ?? '',
    );
    return { success: true };
  }
}
