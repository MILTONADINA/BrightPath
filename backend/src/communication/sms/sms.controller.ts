import { Controller, Post, Body, UseGuards } from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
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
  @ApiOperation({
    summary:
      'Send an SMS message (refused: raw-number sends must use the communication outbox)',
  })
  @ApiCreatedResponse({ description: 'Never returned; the route is refused.' })
  @ApiForbiddenResponse({
    description:
      'COMM_CAPABILITY_NOT_GRANTED, or SMS.DIRECT_SEND.REFUSED (features/feature-09 FR-023)',
  })
  sendSms(@Body() _dto: SendSmsDto): Promise<never> {
    // FR-023 + FR-015: raw phone numbers carry no relationship or purpose to recheck
    // before the effect, so this route never reaches the provider.
    return this.smsService.refuseRouteDirectSend();
  }

  @Post('send-bulk')
  @UseGuards(CommSendPermissionGuard)
  @CommSendPermission({ kind: 'broadcast', channel: 'sms' })
  // Paid external dispatch fanned out to a recipient group: throttle.
  @Throttle({ long: { ttl: 60000, limit: 5 } })
  @ApiOperation({
    summary:
      'Send bulk SMS messages (refused: bulk SMS is accepted only through the communication outbox)',
  })
  @ApiCreatedResponse({ description: 'Never returned; the route is refused.' })
  @ApiForbiddenResponse({
    description:
      'COMM_CAPABILITY_NOT_GRANTED, or SMS.BULK.OUTBOX_REQUIRED (features/feature-09 FR-023)',
  })
  sendBulkSms(@Body() _dto: SendBulkSmsDto): Promise<never> {
    // FR-023: the class / grade-level / all-parents audience is not
    // relationship-resolved and has no purpose; POST /communication/outbox is the
    // only bulk SMS acceptance path.
    return this.smsService.sendBulkSms();
  }
}
