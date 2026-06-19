import {
  Body,
  Controller,
  ForbiddenException,
  Get,
  HttpCode,
  HttpStatus,
  HttpException,
  Post,
  Req,
  ServiceUnavailableException,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Request } from 'express';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { SkipRoles } from '../auth/skip-roles.decorator';
import { MiscAuthOtpService } from './misc-auth-otp.service';
import { MiscAuthOtpChallengeService } from './misc-auth-otp-challenge.service';
import {
  MarkPhoneVerifiedDto,
  SendPhoneOtpDto,
  VerifyPhoneOtpDto,
} from './dto/misc-misc.dto';

@ApiTags('Auth OTP')
@ApiBearerAuth('supabase-jwt')
@Controller('auth/otp')
@UseGuards(SupabaseGuard, RolesGuard)
@SkipRoles()
export class MiscAuthOtpController {
  constructor(
    private readonly service: MiscAuthOtpService,
    private readonly challenge: MiscAuthOtpChallengeService,
  ) {}

  /**
   * SELF-ONLY. Issue an SMS OTP to the caller's own phone (req.user.sub /
   * req.user.tenant_id — never a client-supplied id, F-002). Fails closed:
   * 429 if a code was sent < 60s ago; 503 SMS_NOT_CONFIGURED if the SMS
   * provider is unavailable — never a fabricated success.
   */
  @Post('send')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: "Send an SMS OTP to the caller's own phone" })
  async send(@Body() dto: SendPhoneOtpDto, @Req() req: Request) {
    const callerId = req.user?.sub;
    const tenantId = req.user?.tenant_id;
    if (!callerId) throw new ForbiddenException('No authenticated user');
    if (!tenantId) throw new ForbiddenException('Missing tenant context');

    const result = await this.challenge.send(callerId, tenantId, dto.phone);
    if ('tooSoon' in result) {
      throw new HttpException(
        { code: 'TOO_MANY_REQUESTS' },
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
    if ('smsNotConfigured' in result) {
      throw new ServiceUnavailableException({ code: 'SMS_NOT_CONFIGURED' });
    }
    return { id: result.id };
  }

  /**
   * SELF-ONLY. Verify a code against the caller's own challenge. Honest
   * success/failure — never trusts a client "verified" claim. On success the
   * caller's phone_verified_at is stamped + an audit row written.
   */
  @Post('verify')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: "Verify an SMS OTP for the caller's own phone" })
  async verify(@Body() dto: VerifyPhoneOtpDto, @Req() req: Request) {
    const callerId = req.user?.sub;
    const tenantId = req.user?.tenant_id;
    if (!callerId) throw new ForbiddenException('No authenticated user');
    if (!tenantId) throw new ForbiddenException('Missing tenant context');
    return this.challenge.verify(
      callerId,
      tenantId,
      dto.code,
      dto.verificationId,
    );
  }

  /**
   * SELF-ONLY. The target user is ALWAYS the authenticated caller (req.user.sub),
   * never a client-supplied id — otherwise any authenticated user could overwrite
   * an arbitrary (cross-tenant) user's phone + verification stamp (audit F-002).
   * dto.phone is the caller's own phone to record; dto.userId (if sent) is ignored.
   */
  @Post('mark-phone-verified')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: "Mark the caller's own phone as verified after OTP success",
  })
  markPhoneVerified(@Body() dto: MarkPhoneVerifiedDto, @Req() req: Request) {
    const callerId = req.user?.sub;
    if (!callerId) throw new ForbiddenException('No authenticated user');
    return this.service.markPhoneVerified(callerId, dto.phone);
  }

  /** SELF-ONLY: returns the caller's own phone-verification status (audit F-072). */
  @Get('phone-verified')
  @ApiOperation({ summary: "Check whether the caller's own phone is verified" })
  isPhoneVerified(@Req() req: Request) {
    const callerId = req.user?.sub;
    if (!callerId) throw new ForbiddenException('No authenticated user');
    return this.service.isPhoneVerified(callerId);
  }
}
