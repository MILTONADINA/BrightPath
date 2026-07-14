import {
  Controller,
  Get,
  Post,
  Param,
  UseGuards,
  ParseUUIDPipe,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { SkipRoles } from '../auth/skip-roles.decorator';
import { CurrentUser } from '../auth/current-user.decorator';
import {
  NotificationsSystemService,
  SystemNotification,
} from './notifications-system.service';

interface AuthenticatedUser {
  sub: string;
  tenant_id?: string;
}

@ApiTags('Notifications')
@ApiBearerAuth('supabase-jwt')
@Controller('notifications')
@UseGuards(SupabaseGuard, RolesGuard)
export class NotificationsSystemController {
  constructor(private readonly service: NotificationsSystemService) {}

  @Get('system')
  @SkipRoles() // Any authenticated user reads their own system notifications
  @ApiOperation({ summary: 'List platform/system notifications for the user' })
  @ApiResponse({ status: 200, description: 'System notification list' })
  listSystem(
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<SystemNotification[]> {
    return this.service.listSystem(user.sub);
  }

  @Post('system/:id/read')
  @SkipRoles() // Any authenticated user marks their own notification read
  @ApiOperation({ summary: 'Mark a system notification as read' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Notification marked as read' })
  markSystemRead(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<SystemNotification> {
    return this.service.markSystemRead(user.sub, id);
  }
}
