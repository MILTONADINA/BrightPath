import {
  Controller,
  Post,
  Body,
  Delete,
  UseGuards,
  ForbiddenException,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { NotificationService } from './notification.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { SkipRoles } from '../auth/skip-roles.decorator';
import { CurrentUser } from '../auth/current-user.decorator';
import {
  CreateBulkNotificationsDto,
  NotifyGradeReleaseDto,
} from './dto/notifications.dto';
import {
  RegisterDeviceTokenDto,
  UnregisterDeviceTokenDto,
} from './dto/device-token.dto';
import { requireTenantId } from '../common/require-tenant-id';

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
export class NotificationBroadcastController {
  constructor(private readonly notificationService: NotificationService) {}

  // ============ BULK & BROADCAST ============

  @Post('bulk')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Send a batch of notifications to multiple users' })
  @ApiResponse({
    status: 201,
    description: 'Notifications created and queued for delivery',
  })
  async createBulk(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateBulkNotificationsDto,
  ) {
    // Never trust the body's tenant_id: stamp the caller's JWT tenant on every
    // item and let the service drop any recipient that isn't in this tenant.
    const tenantId = user.tenant_id;
    if (!tenantId) throw new ForbiddenException('No tenant context');
    await this.notificationService.createBulkNotifications(
      dto.notifications,
      tenantId,
    );
    return { success: true };
  }

  @Post('grade-release')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER, UserRole.HOD)
  @ApiOperation({
    summary:
      'Fan-out grade release notifications to all students/parents in a class',
    description:
      'Creates individual notifications for each student and parent in the class when grades are released for an assessment.',
  })
  @ApiResponse({
    status: 200,
    description: 'Notifications sent',
    schema: { properties: { notifiedCount: { type: 'number' } } },
  })
  async notifyGradeRelease(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: NotifyGradeReleaseDto,
  ) {
    const count = await this.notificationService.fanOutGradeRelease(
      requireTenantId(user.tenant_id),
      dto.assessmentId,
      dto.assessmentName,
      dto.courseName,
      dto.className,
    );
    return { notifiedCount: count };
  }

  // ============ DEVICE TOKENS (FCM) ============

  @Post('device-token')
  @SkipRoles() // Any authenticated user can register their device for push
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
  @SkipRoles() // Any authenticated user can unregister their device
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
