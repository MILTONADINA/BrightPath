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
import { CurrentUser } from '../auth/current-user.decorator';
import { UpdateNotificationPreferencesDto } from './dto/update-notification-preferences.dto';

interface AuthenticatedUser {
  sub: string;
  tenant_id?: string;
}

@Controller('notifications')
export class NotificationController {
  constructor(private readonly notificationService: NotificationService) {}

  // ==================== Notification Preferences ====================

  /**
   * Get current user's notification preferences
   */
  @Get('preferences')
  @UseGuards(SupabaseGuard)
  async getMyPreferences(@CurrentUser() user: AuthenticatedUser) {
    return this.notificationService.getPreferences(user.sub);
  }

  /**
   * Update current user's notification preferences
   */
  @Patch('preferences')
  @UseGuards(SupabaseGuard)
  async updateMyPreferences(
    @CurrentUser() user: AuthenticatedUser,
    @Body() data: UpdateNotificationPreferencesDto,
  ) {
    return this.notificationService.updatePreferences(user.sub, data);
  }

  // ==================== Notifications (Legacy - userId in body) ====================

  @Get()
  async getNotifications(
    @Query('userId') userId: string,
    @Query('limit') limit?: string,
    @Query('unreadOnly') unreadOnly?: string,
  ) {
    return this.notificationService.getUserNotifications(userId, {
      limit: limit ? parseInt(limit) : undefined,
      unreadOnly: unreadOnly === 'true',
    });
  }

  @Post(':id/read')
  async markAsRead(@Param('id') id: string, @Body('userId') userId: string) {
    await this.notificationService.markAsRead(id, userId);
    return { success: true };
  }

  @Post('read-all')
  async markAllAsRead(@Body('userId') userId: string) {
    await this.notificationService.markAllAsRead(userId);
    return { success: true };
  }

  @Delete(':id')
  async deleteNotification(
    @Param('id') id: string,
    @Query('userId') userId: string,
  ) {
    await this.notificationService.deleteNotification(id, userId);
    return { success: true };
  }
}
