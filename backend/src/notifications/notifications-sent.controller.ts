import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiResponse,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { SkipRoles } from '../auth/skip-roles.decorator';
import { CurrentUser } from '../auth/current-user.decorator';
import { SentNotificationsQueryDto } from './dto/sent-notifications-query.dto';
import {
  NotificationsSentService,
  SentNotification,
} from './notifications-sent.service';

interface AuthenticatedUser {
  sub: string;
  tenant_id?: string;
}

@ApiTags('Notifications')
@ApiBearerAuth('supabase-jwt')
@Controller('notifications')
@UseGuards(SupabaseGuard, RolesGuard)
export class NotificationsSentController {
  constructor(private readonly service: NotificationsSentService) {}

  @Get('sent')
  @SkipRoles()
  @ApiOperation({ summary: 'List notifications sent by the current user' })
  @ApiResponse({ status: 200, description: 'Sent notification list' })
  async listSent(
    @CurrentUser() user: AuthenticatedUser,
    @Query() _query: SentNotificationsQueryDto,
  ): Promise<SentNotification[]> {
    return this.service.listSent(user.sub);
  }
}
