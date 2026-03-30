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
import { CurrentUser } from '../auth/current-user.decorator';
import { UpdateNotificationPreferencesDto } from './dto/update-notification-preferences.dto';
import {
  NotificationsQueryDto,
  CreateBulkNotificationsDto,
  NotifyGradeReleaseDto,
} from './dto/notifications.dto';
import { RegisterDeviceTokenDto, UnregisterDeviceTokenDto } from './dto/device-token.dto';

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

  @ApiOperation({ summary: 'Get notification preferences' })
  @ApiResponse({ status: 200, description: 'Get notification preferences' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @Get('preferences')
  @ApiOperation({ summary: 'Get current user\'s notification preferences' })
  @ApiResponse({ status: 200, description: 'Notification channel and type preferences' })
  async getMyPreferences(@CurrentUser() user: AuthenticatedUser) {
    return this.notificationService.getPreferences(user.sub);
  }

  @Patch('preferences')
  @ApiOperation({ summary: 'Update notification preferences (channels and types)' })
  @ApiResponse({ status: 200, description: 'Preferences updated' })
  async updateMyPreferences(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UpdateNotificationPreferencesDto,
  ) {
    return this.notificationService.updatePreferences(user.sub, dto);
  }

  // ============ NOTIFICATIONS ============

  @Get('unread-count')
  @ApiOperation({ summary: 'Get count of unread notifications' })
  @ApiResponse({ status: 200, description: 'Unread count', schema: { properties: { count: { type: 'number' } } } })
  async getUnreadCount(@CurrentUser() user: AuthenticatedUser) {
    const count = await this.notificationService.getUnreadCount(user.sub, user.tenant_id ?? '');
    return { count };
  }

  @Get()
  @ApiOperation({ summary: 'List notifications for the current user' })
  @ApiResponse({ status: 200, description: 'Notification list' })
  async getNotifications(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: NotificationsQueryDto,
  ) {
    return this.notificationService.getUserNotifications(user.sub, user.tenant_id ?? '', {
      limit: query.limit,
      unreadOnly: query.unreadOnly === 'true',
    });
  }

  @Post(':id/read')
  @ApiOperation({ summary: 'Mark a single notification as read' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Notification marked as read' })
  async markAsRead(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    await this.notificationService.markAsRead(id, user.sub, user.tenant_id ?? '');
    return { success: true };
  }

  @Post('read-all')
  @ApiOperation({ summary: 'Mark all notifications as read for the current user' })
  @ApiResponse({ status: 200, description: 'All notifications marked as read' })
  async markAllAsRead(@CurrentUser() user: AuthenticatedUser) {
    await this.notificationService.markAllAsRead(user.sub, user.tenant_id ?? '');
    return { success: true };
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete a notification' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Notification deleted' })
  async deleteNotification(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    await this.notificationService.deleteNotification(id, user.sub, user.tenant_id ?? '');
    return { success: true };
  }

  // ============ BULK & BROADCAST ============

  @Post('bulk')
  @ApiOperation({ summary: 'Send a batch of notifications to multiple users' })
  @ApiResponse({ status: 201, description: 'Notifications created and queued for delivery' })
  async createBulk(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateBulkNotificationsDto,
  ) {
    await this.notificationService.createBulkNotifications(dto.notifications);
    return { success: true };
  }

  @Post('grade-release')
  @ApiOperation({
    summary: 'Fan-out grade release notifications to all students/parents in a class',
    description: 'Creates individual notifications for each student and parent in the class when grades are released for an assessment.',
  })
  @ApiResponse({ status: 200, description: 'Notifications sent', schema: { properties: { notifiedCount: { type: 'number' } } } })
  async notifyGradeRelease(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: NotifyGradeReleaseDto,
  ) {
    const count = await this.notificationService.fanOutGradeRelease(
      user.tenant_id ?? '',
      dto.assessmentId,
      dto.assessmentName,
      dto.courseName,
      dto.className,
    );
    return { notifiedCount: count };
  }

  // ============ DEVICE TOKENS (FCM) ============

  @Post('device-token')
  @ApiOperation({ summary: 'Register a device token for push notifications' })
  @ApiResponse({ status: 201, description: 'Device token registered' })
  async registerDeviceToken(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: RegisterDeviceTokenDto,
  ) {
    await this.notificationService.registerDeviceToken(
      user.sub,
      dto.token,
      dto.platform,
    );
    return { success: true };
  }

  @Delete('device-token')
  @ApiOperation({ summary: 'Unregister a device token' })
  @ApiResponse({ status: 200, description: 'Device token removed' })
  async unregisterDeviceToken(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UnregisterDeviceTokenDto,
  ) {
    await this.notificationService.unregisterDeviceToken(user.sub, dto.token);
    return { success: true };
  }
}
