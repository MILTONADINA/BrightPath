import { Body, Controller, Post, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { ProjectedResponse } from '../common/validation/response-projection';
import { Throttle } from '@nestjs/throttler';
import type { Request } from 'express';
import { SkipSubscription } from '../common/decorators/skip-subscription.decorator';
import { AllowWithoutMfa } from './allow-without-mfa.decorator';
import type { AuthenticatedRequest } from './authenticated-request.interface';
import {
  PasskeyAuthenticationOptionsDto,
  PasskeyAuthenticationOptionsResultDto,
  PasskeyAuthenticationResultDto,
  PasskeyRegistrationOptionsDto,
  PasskeyRegistrationOptionsResultDto,
  PasskeyRegistrationResultDto,
  VerifyPasskeyAuthenticationDto,
  VerifyPasskeyRegistrationDto,
} from './dto/passkey.dto';
import { PasskeyService } from './passkey.service';
import { Public } from './public.decorator';
import { SupabaseGuard } from './supabase.guard';
import {
  CeremonyOperation,
  CeremonyReleaseGuard,
} from '../auth-ceremonies/ceremony-release.guard';

function requestNetwork(req: Request): string {
  return req.ip || req.socket.remoteAddress || 'unknown';
}

@ApiTags('Passkeys')
@ApiBearerAuth('supabase-jwt')
@Controller('auth/passkeys')
@SkipSubscription()
// FR-010 / O-05-1: never admitted in release 1; denied before the credential guard.
@CeremonyOperation('BP-IDENTITY-PASSKEY-001')
@UseGuards(CeremonyReleaseGuard, SupabaseGuard)
export class PasskeyController {
  constructor(private readonly passkeys: PasskeyService) {}

  @Post('registration/options')
  @AllowWithoutMfa()
  @Throttle({ long: { limit: 10, ttl: 60_000 } })
  @ApiOperation({ summary: 'Start a passkey registration ceremony' })
  @ProjectedResponse(PasskeyRegistrationOptionsResultDto)
  registrationOptions(
    @Req() req: Request & AuthenticatedRequest,
    @Body() input: PasskeyRegistrationOptionsDto,
  ) {
    return this.passkeys.registrationOptions(
      {
        userId: req.user.sub,
        tenantId: req.user.tenant_id ?? null,
        email: req.user.email,
      },
      input,
      requestNetwork(req),
    );
  }

  @Post('registration/verify')
  @AllowWithoutMfa()
  @Throttle({ long: { limit: 10, ttl: 60_000 } })
  @ApiOperation({ summary: 'Verify and store a passkey registration' })
  @ProjectedResponse(PasskeyRegistrationResultDto)
  verifyRegistration(
    @Req() req: Request & AuthenticatedRequest,
    @Body() input: VerifyPasskeyRegistrationDto,
  ) {
    return this.passkeys.verifyRegistration(
      {
        userId: req.user.sub,
        tenantId: req.user.tenant_id ?? null,
        email: req.user.email,
      },
      input,
    );
  }

  @Public()
  @Post('authentication/options')
  @Throttle({ long: { limit: 10, ttl: 60_000 } })
  @ApiOperation({ summary: 'Start an opaque passkey login ceremony' })
  @ProjectedResponse(PasskeyAuthenticationOptionsResultDto)
  authenticationOptions(
    @Req() req: Request,
    @Body() input: PasskeyAuthenticationOptionsDto,
  ) {
    return this.passkeys.authenticationOptions(input, requestNetwork(req));
  }

  @Public()
  @Post('authentication/verify')
  @Throttle({ long: { limit: 10, ttl: 60_000 } })
  @ApiOperation({
    summary: 'Verify a passkey and issue a one-use auth exchange',
  })
  @ProjectedResponse(PasskeyAuthenticationResultDto)
  verifyAuthentication(@Body() input: VerifyPasskeyAuthenticationDto) {
    return this.passkeys.verifyAuthentication(input);
  }
}
