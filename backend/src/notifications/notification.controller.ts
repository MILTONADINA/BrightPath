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
} from '@nestjs/common';
import { NotificationService } from './notification.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { CurrentUser } from '../auth/current-user.decorator';
import { UpdateNotificationPreferencesDto } from './dto/update-notification-preferences.dto';

interface AuthenticatedUser {
  sub: string;
  tenant_id?: string;
}

@Controller('notifications')
@UseGuards(SupabaseGuard, RolesGuard)
export class NotificationController {
  constructor(private readonly notificationService: NotificationService) {}

  // ==================== Notification Preferences ====================

  /**
   * Get current user's notification preferences
   */
  @Get('preferences')
  async getMyPreferences(@CurrentUser() user: AuthenticatedUser) {
    return this.notificationService.getPreferences(user.sub);
  }

  /**
   * Update current user's notification preferences
   */
  @Patch('preferences')
  async updateMyPreferences(
    @CurrentUser() user: AuthenticatedUser,
    @Body() data: UpdateNotificationPreferencesDto,
  ) {
    return this.notificationService.updatePreferences(user.sub, data);
  }

  // ==================== Notifications ====================

  /**
   * Get current user's notifications.
   * Uses authenticated user ID — never accepts userId from query params.
   */
  @Get()
  async getNotifications(
    @CurrentUser() user: AuthenticatedUser,
    @Query('limit') limit?: string,
    @Query('unreadOnly') unreadOnly?: string,
  ) {
    return this.notificationService.getUserNotifications(user.sub, {
      limit: limit ? parseInt(limit) : undefined,
      unreadOnly: unreadOnly === 'true',
    });
  }

  /**
   * Mark a specific notification as read.
   * Verifies the notification belongs to the authenticated user.
   */
  @Post(':id/read')
  async markAsRead(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    await this.notificationService.markAsRead(id, user.sub);
    return { success: true };
  }

  /**
   * Mark all notifications as read for the authenticated user.
   */
  @Post('read-all')
  async markAllAsRead(@CurrentUser() user: AuthenticatedUser) {
    await this.notificationService.markAllAsRead(user.sub);
    return { success: true };
  }

  /**
   * Delete a notification.
   * Verifies the notification belongs to the authenticated user.
   */
  @Delete(':id')
  async deleteNotification(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    await this.notificationService.deleteNotification(id, user.sub);
    return { success: true };
  }
}
