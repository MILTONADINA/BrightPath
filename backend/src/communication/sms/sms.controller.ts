import { Controller, Post, Body, UseGuards, Req } from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { Request } from 'express';
import { SmsService } from './sms.service';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { RolesGuard } from '../../auth/roles.guard';
import { Roles, UserRole } from '../../auth/roles.decorator';
import { SendSmsDto, SendBulkSmsDto } from './dto/send-sms.dto';
import {
  CommSendPermission,
  CommSendPermissionGuard,
} from '../comm-send-permission.guard';
import {
  FeatureEntitlementGuard,
  RequireEntitlement,
} from '../../entitlements/feature-entitlement.guard';
import { createSmsDispatchContext } from './sms-dispatch-governance.helper';
import { requireTenantId } from '../../common/require-tenant-id';
import { isExplicitDevelopmentOrTest } from '../../common/runtime-environment';

@ApiTags('SMS')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('sms')
@UseGuards(SupabaseGuard, RolesGuard, FeatureEntitlementGuard)
@RequireEntitlement('sms_notifications')
// R70: paid external dispatch (billable Africa's Talking, and send-bulk fans out
// to the WHOLE tenant's parents/staff) with NO per-caller audience scoping —
// restrict to admin-tier, matching the sibling mass-comms endpoints
// (notification-broadcast /bulk, communication /broadcasts = ADMIN/PRINCIPAL).
// A subject TEACHER/HOD must not blast school-wide paid SMS.
@Roles(UserRole.ADMIN, UserRole.SCHOOL_ADMIN, UserRole.PRINCIPAL)
export class SmsController {
  constructor(private readonly smsService: SmsService) {}

  @Post('send')
  @UseGuards(CommSendPermissionGuard)
  @CommSendPermission({ kind: 'send', channel: 'sms' })
  // Paid external dispatch (one billable Africa's Talking call per recipient):
  // throttle to curb cost-amplification / quota-exhaustion abuse.
  @Throttle({ long: { ttl: 60000, limit: 5 } })
  @ApiOperation({ summary: 'Send an SMS message' })
  async sendSms(@Body() dto: SendSmsDto, @Req() req: Request) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    const context =
      !isExplicitDevelopmentOrTest() && tenantId && req.user?.sub
        ? createSmsDispatchContext({
            actorId: req.user.sub,
            actorKind: 'route',
            audience: dto.recipients.length > 1 ? 'broadcast' : 'send',
          })
        : undefined;
    return context
      ? this.smsService.sendSms(
          dto.recipients,
          dto.message,
          dto.senderId,
          tenantId,
          context,
        )
      : this.smsService.sendSms(
          dto.recipients,
          dto.message,
          dto.senderId,
          tenantId,
        );
  }

  @Post('send-bulk')
  @UseGuards(CommSendPermissionGuard)
  @CommSendPermission({ kind: 'broadcast', channel: 'sms' })
  // Paid external dispatch fanned out to a recipient group: throttle.
  @Throttle({ long: { ttl: 60000, limit: 5 } })
  @ApiOperation({ summary: 'Send bulk SMS messages' })
  async sendBulkSms(@Body() dto: SendBulkSmsDto, @Req() req: Request) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    const context =
      !isExplicitDevelopmentOrTest() && tenantId && req.user?.sub
        ? createSmsDispatchContext({
            actorId: req.user.sub,
            actorKind: 'route',
            audience: 'broadcast',
          })
        : undefined;
    return context
      ? this.smsService.sendBulkSms(
          dto.recipientType,
          dto.message,
          tenantId,
          dto.filterIds,
          dto.intent ?? 'routine',
          context,
        )
      : this.smsService.sendBulkSms(
          dto.recipientType,
          dto.message,
          tenantId,
          dto.filterIds,
          dto.intent ?? 'routine',
        );
  }
}
