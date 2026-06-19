import {
  Controller,
  Get,
  Patch,
  Post,
  Body,
  HttpCode,
  HttpStatus,
  UseGuards,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { NotificationService } from './notification.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { SkipRoles } from '../auth/skip-roles.decorator';
import { CurrentUser } from '../auth/current-user.decorator';
import { UpdateNotificationPreferencesDto } from './dto/update-notification-preferences.dto';

interface AuthenticatedUser {
  sub: string;
  tenant_id?: string;
}

@ApiTags('Notifications')
@ApiBearerAuth('supabase-jwt')
@Controller('notifications')
@UseGuards(SupabaseGuard, RolesGuard)
export class NotificationPreferencesController {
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

  @Post('preferences')
  @HttpCode(HttpStatus.OK)
  @SkipRoles() // POST alias for the portal's full-save preferences action
  @ApiOperation({ summary: 'Save notification preferences (POST alias)' })
  @ApiResponse({ status: 200, description: 'Preferences saved' })
  async saveMyPreferences(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UpdateNotificationPreferencesDto,
  ) {
    return this.notificationService.updatePreferences(
      user.sub,
      dto,
      user.tenant_id,
    );
  }
}
