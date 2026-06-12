import { Controller, Post, Body, UseGuards, Req } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { Request } from 'express';
import { SmsService } from './sms.service';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { RolesGuard } from '../../auth/roles.guard';
import { Roles, UserRole } from '../../auth/roles.decorator';
import { SendSmsDto, SendBulkSmsDto } from './dto/send-sms.dto';

@ApiTags('SMS')
@ApiBearerAuth('supabase-jwt')
@Controller('sms')
@UseGuards(SupabaseGuard, RolesGuard)
@Roles(
  UserRole.ADMIN,
  UserRole.SCHOOL_ADMIN,
  UserRole.PRINCIPAL,
  UserRole.HOD,
  UserRole.TEACHER,
)
export class SmsController {
  constructor(private readonly smsService: SmsService) {}

  @Post('send')
  // Paid external dispatch (one billable Africa's Talking call per recipient):
  // throttle to curb cost-amplification / quota-exhaustion abuse.
  @Throttle({ long: { ttl: 60000, limit: 5 } })
  @ApiOperation({ summary: 'Send an SMS message' })
  async sendSms(@Body() dto: SendSmsDto, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.smsService.sendSms(
      dto.recipients,
      dto.message,
      dto.senderId,
      tenantId,
    );
  }

  @Post('send-bulk')
  // Paid external dispatch fanned out to a recipient group: throttle.
  @Throttle({ long: { ttl: 60000, limit: 5 } })
  @ApiOperation({ summary: 'Send bulk SMS messages' })
  async sendBulkSms(@Body() dto: SendBulkSmsDto, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.smsService.sendBulkSms(
      dto.recipientType,
      dto.message,
      tenantId,
      dto.filterIds,
    );
  }
}
