import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Post,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { CurrentUser } from '../auth/current-user.decorator';
import { MiscGuardianVerifyService } from './misc-guardian-verify.service';
import {
  CreateParentVerificationDto,
  SendOtpDto,
  ValidateOtpDto,
} from './dto/misc-guardian-verify.dto';

@ApiTags('Guardians')
@ApiBearerAuth('supabase-jwt')
@Controller('guardians/verify')
@UseGuards(SupabaseGuard, RolesGuard)
export class MiscGuardianVerifyController {
  constructor(private readonly service: MiscGuardianVerifyService) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @Roles(
    UserRole.ADMIN,
    UserRole.PRINCIPAL,
    UserRole.TEACHER,
    UserRole.CLASS_TEACHER,
  )
  @ApiOperation({ summary: 'Create a guardian<->student verification record' })
  create(
    @Body() dto: CreateParentVerificationDto,
    @CurrentUser() user: { sub: string },
  ) {
    return this.service.createVerification(user.sub, dto);
  }

  @Post('otp')
  @HttpCode(HttpStatus.OK)
  // Strict per-caller cap: each send is a REAL out-of-band SMS/email to the
  // guardian, so throttle well below the global 120/min tier (anti-bombing).
  // The service also enforces a 60s per-guardian resend cooldown.
  @Throttle({ short: { limit: 3, ttl: 60000 } })
  @Roles(
    UserRole.ADMIN,
    UserRole.PRINCIPAL,
    UserRole.TEACHER,
    UserRole.CLASS_TEACHER,
  )
  @ApiOperation({
    summary: 'Generate a guardian verification OTP and send it out-of-band',
    description:
      'Mints a 6-digit code, stores it, and delivers it to the guardian via ' +
      'email/SMS. The code is never returned in the response.',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'OTP generated and dispatched out-of-band',
    schema: {
      type: 'object',
      properties: { success: { type: 'boolean', example: true } },
    },
  })
  sendOtp(
    @Body() dto: SendOtpDto,
    @CurrentUser() user: { sub: string },
  ): Promise<{ success: true }> {
    return this.service.sendOtp(user.sub, dto);
  }

  @Post('otp/validate')
  @HttpCode(HttpStatus.OK)
  @Roles(
    UserRole.ADMIN,
    UserRole.PRINCIPAL,
    UserRole.TEACHER,
    UserRole.CLASS_TEACHER,
  )
  @ApiOperation({ summary: 'Validate a guardian verification OTP' })
  validateOtp(
    @Body() dto: ValidateOtpDto,
    @CurrentUser() user: { sub: string },
  ) {
    return this.service.validateOtp(user.sub, dto);
  }
}
