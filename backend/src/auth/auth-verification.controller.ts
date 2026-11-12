import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Post,
  UseGuards,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { SupabaseGuard } from './supabase.guard';
import { RolesGuard } from './roles.guard';
import { Public } from './public.decorator';
import {
  AuthVerificationService,
  GenerateCodeResult,
  ResendCodeResult,
  VerifyCodeResult,
} from './auth-verification.service';
import {
  GenerateVerificationDto,
  ResendVerificationDto,
  VerifyVerificationDto,
} from './dto/verification.dto';
import { ProjectedResponse } from '../common/validation/response-projection';
import * as R from './dto/auth-verification-response.dto';

/**
 * Pre-tenant EMAIL verification-code endpoints (portal EmailVerificationStep).
 * All routes are @Public() — this runs during signup before any tenant/auth
 * context exists — and throttled to prevent code-generation / email-bomb abuse.
 * Each challenge receives an opaque server-generated UUID; the client-supplied
 * userId is never trusted as challenge ownership.
 */
@ApiTags('Auth')
@Controller('auth/verification')
@UseGuards(SupabaseGuard, RolesGuard)
export class AuthVerificationController {
  constructor(private readonly service: AuthVerificationService) {}

  @Post('generate')
  @Public()
  @HttpCode(HttpStatus.OK)
  @Throttle({ short: { limit: 3, ttl: 60000 } })
  @ApiOperation({ summary: 'Generate an email verification code' })
  @ProjectedResponse(R.ApiDtoErrorsGenerateVerificationResponseDto)
  generate(@Body() dto: GenerateVerificationDto): Promise<GenerateCodeResult> {
    return this.service.generate(dto.email);
  }

  @Post('resend')
  @Public()
  @HttpCode(HttpStatus.OK)
  @Throttle({ short: { limit: 3, ttl: 60000 } })
  @ApiOperation({ summary: 'Resend an email verification code (60s cooldown)' })
  @ProjectedResponse(R.ApiDtoErrorsResendVerificationResponseDto)
  resend(@Body() dto: ResendVerificationDto): Promise<ResendCodeResult> {
    return this.service.resend(dto.email, dto.challengeId);
  }

  @Post('verify')
  @Public()
  @HttpCode(HttpStatus.OK)
  @Throttle({ short: { limit: 10, ttl: 60000 } })
  @ApiOperation({ summary: 'Verify a submitted email verification code' })
  @ProjectedResponse(R.ApiDtoErrorsVerifyVerificationResponseDto)
  verify(@Body() dto: VerifyVerificationDto): Promise<VerifyCodeResult> {
    return this.service.verify(dto.email, dto.code, dto.challengeId);
  }
}
