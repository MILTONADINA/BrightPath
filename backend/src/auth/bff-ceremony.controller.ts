import {
  Body,
  Controller,
  HttpCode,
  Post,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import {
  ApiAcceptedResponse,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiTooManyRequestsResponse,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { Request, Response } from 'express';
import { SkipSubscription } from '../common/decorators/skip-subscription.decorator';
import { AllowPasswordChange } from './allow-password-change.decorator';
import { AllowWithoutMfa } from './allow-without-mfa.decorator';
import { BffCeremonyService } from './bff-ceremony.service';
import { BffTransition } from './bff-transition.decorator';
import { ApiCeremonyErrors } from './bff-ceremony-errors.helper';
import {
  BffAcceptedResponseDto,
  BffCredentialRedemptionDto,
  BffPasswordChangeDto,
  BffPasswordChangeResponseDto,
  BffReauthDto,
  BffReauthResponseDto,
  BffRecoveryRequestDto,
} from './dto/bff-ceremony.dto';
import { Public } from './public.decorator';
import { SupabaseGuard } from './supabase.guard';

/**
 * INV-SEC-030 identity ceremonies beyond the five session transitions
 * (ADR-005, AUTH-WEB-AC-006). Browser-only: exact Origin, Fetch Metadata and no
 * Authorization header. The first three routes are link ceremonies
 * (@Public() + @BffTransition(): the ordinary cookie intake defers to the
 * ceremony policy and a presented cookie is never authority). Reauth and
 * password change are ordinary cookie-authenticated requests, metered per
 * principal, that also prove the current password. All answer 503 while the
 * ceremony runtime is disabled.
 */
@ApiTags('Auth')
@ApiTooManyRequestsResponse({ description: 'Request rate limit exceeded' })
@Controller('auth/web-session')
@SkipSubscription()
export class BffCeremonyController {
  constructor(private readonly ceremonies: BffCeremonyService) {}

  @Post('recovery/request')
  @Public()
  @BffTransition()
  @HttpCode(202)
  @Throttle({ long: { ttl: 60000, limit: 5 } })
  @ApiCeremonyErrors('recoveryRequest')
  @ApiOperation({ summary: 'Request a single-use password-recovery link' })
  @ApiAcceptedResponse({ type: BffAcceptedResponseDto })
  requestRecovery(
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
    @Body() body: BffRecoveryRequestDto,
  ): Promise<BffAcceptedResponseDto> {
    return this.ceremonies.requestRecovery(request, response, body);
  }

  @Post('recovery/complete')
  @Public()
  @BffTransition()
  @HttpCode(204)
  @Throttle({ long: { ttl: 60000, limit: 10 } })
  @ApiCeremonyErrors('credentialLink')
  @ApiOperation({ summary: 'Redeem a recovery link and choose a new password' })
  @ApiNoContentResponse()
  completeRecovery(
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
    @Body() body: BffCredentialRedemptionDto,
  ): Promise<void> {
    return this.ceremonies.completeRecovery(request, response, body);
  }

  @Post('setup/complete')
  @Public()
  @BffTransition()
  @HttpCode(204)
  @Throttle({ long: { ttl: 60000, limit: 10 } })
  @ApiCeremonyErrors('credentialLink')
  @ApiOperation({
    summary: 'Redeem an account-setup link and set the first password',
  })
  @ApiNoContentResponse()
  completeSetup(
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
    @Body() body: BffCredentialRedemptionDto,
  ): Promise<void> {
    return this.ceremonies.completeSetup(request, response, body);
  }

  @Post('reauth')
  @UseGuards(SupabaseGuard)
  @AllowPasswordChange()
  @AllowWithoutMfa()
  @HttpCode(200)
  @Throttle({ long: { ttl: 60000, limit: 5 } })
  @ApiCeremonyErrors('reauth')
  @ApiOperation({
    summary: 'Step-up: re-authenticate with the current password',
  })
  @ApiOkResponse({ type: BffReauthResponseDto })
  reauth(
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
    @Body() body: BffReauthDto,
  ): Promise<BffReauthResponseDto> {
    return this.ceremonies.reauth(request, response, body);
  }

  @Post('password/change')
  @UseGuards(SupabaseGuard)
  @AllowPasswordChange()
  @AllowWithoutMfa()
  @HttpCode(200)
  @Throttle({ long: { ttl: 60000, limit: 5 } })
  @ApiCeremonyErrors('passwordChange')
  @ApiOperation({
    summary:
      'Change the password (also clears a forced change) and replace the session',
  })
  @ApiOkResponse({ type: BffPasswordChangeResponseDto })
  changePassword(
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
    @Body() body: BffPasswordChangeDto,
  ): Promise<BffPasswordChangeResponseDto> {
    return this.ceremonies.changePassword(request, response, body);
  }
}
