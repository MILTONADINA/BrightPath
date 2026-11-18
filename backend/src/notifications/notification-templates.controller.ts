import {
  Controller,
  Get,
  Post,
  Body,
  UseGuards,
  ForbiddenException,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { NotificationTemplatesService } from './notification-templates.service';
import { NotificationService } from './notification.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import {
  CommSendPermission,
  CommSendPermissionGuard,
} from '../communication/comm-send-permission.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { SkipRoles } from '../auth/skip-roles.decorator';
import { CurrentUser } from '../auth/current-user.decorator';
import {
  UpsertNotificationTemplateDto,
  SendTestNotificationDto,
} from './dto/notification-templates.dto';
import { CreateNotificationDto } from './dto/notifications.dto';
import { NotificationTestEntitlementGuard } from './notification-test-entitlement.guard';

const SENDER_ROLES = [
  UserRole.ADMIN,
  UserRole.SCHOOL_ADMIN,
  UserRole.PRINCIPAL,
  UserRole.HOD,
  UserRole.TEACHER,
  UserRole.OWNER,
  UserRole.SCHOOL_OWNER,
];

interface AuthenticatedUser {
  sub: string;
  tenant_id?: string;
}

@ApiTags('Notifications')
@ApiBearerAuth('supabase-jwt')
@Controller('notifications')
@UseGuards(SupabaseGuard, RolesGuard)
export class NotificationTemplatesController {
  constructor(
    private readonly templates: NotificationTemplatesService,
    private readonly notifications: NotificationService,
  ) {}

  @Post()
  @Roles(...SENDER_ROLES)
  // SEC-F2: a person-to-person send needs the FR-024
  // communication.message.send capability (deny-all until a grant source is
  // decided); the service then requires a relationship-resolved recipient.
  @UseGuards(CommSendPermissionGuard)
  @CommSendPermission({ kind: 'send', bodyChannelField: 'type' })
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary: 'Create a single notification for a recipient (sender roles only)',
  })
  @ApiResponse({ status: 201, description: 'Notification created' })
  createNotification(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateNotificationDto,
  ) {
    // Tenant always comes from the caller's JWT — never the request body.
    const tenantId = user.tenant_id;
    if (!tenantId) throw new ForbiddenException('No tenant context');
    return this.notifications.createSingle({
      tenantId,
      senderId: user.sub,
      userId: dto.user_id,
      title: dto.title ?? 'Notification',
      message: dto.message,
      channelLabel: dto.type,
      data: dto.data ?? dto.metadata,
    });
  }

  @Post('templates')
  @Roles(...SENDER_ROLES)
  @ApiOperation({ summary: 'Create or update a notification template' })
  @ApiResponse({ status: 201, description: 'Template saved' })
  upsertTemplate(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UpsertNotificationTemplateDto,
  ) {
    return this.templates.upsertTemplate(user.sub, dto);
  }

  @Get('templates')
  @Roles(...SENDER_ROLES)
  @ApiOperation({ summary: 'List the caller tenant notification templates' })
  @ApiResponse({ status: 200, description: 'Tenant templates returned' })
  listTemplates(@CurrentUser() user: AuthenticatedUser) {
    return this.templates.listTemplates(user.sub);
  }

  @Post('test')
  @UseGuards(NotificationTestEntitlementGuard)
  @SkipRoles() // Any authenticated user can send themselves a test notification
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Send a test notification to the current user' })
  @ApiResponse({ status: 200, description: 'Test notification sent' })
  sendTest(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: SendTestNotificationDto,
  ) {
    return this.templates.sendTest(user.sub, dto);
  }
}
