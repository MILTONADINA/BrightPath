import { Body, Controller, HttpCode, Post, UseGuards } from '@nestjs/common';
import {
  ApiNotFoundResponse,
  ApiOperation,
  ApiProperty,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { IsIn, IsString, Matches, MaxLength } from 'class-validator';
import { SkipSubscription } from '../common/decorators/skip-subscription.decorator';
import { AllowWithoutMfa } from '../auth/allow-without-mfa.decorator';
import { Public } from '../auth/public.decorator';
import { ceremonyOperationDisabledError } from './ceremony-catalogue';
import {
  CeremonyOperation,
  CeremonyReleaseGuard,
} from './ceremony-release.guard';

export class AuthCeremoniesOAuthStartDto {
  @ApiProperty({ enum: ['oidc'] })
  @IsIn(['oidc'])
  provider!: string;
}

export class AuthCeremoniesOAuthCallbackDto {
  @ApiProperty({ maxLength: 256 })
  @IsString()
  @MaxLength(256)
  state!: string;

  @ApiProperty({ maxLength: 2048 })
  @IsString()
  @MaxLength(2048)
  code!: string;

  @ApiProperty({ pattern: '^[A-Za-z0-9._:-]{8,128}$' })
  @Matches(/^[A-Za-z0-9._:-]{8,128}$/)
  intent_id!: string;
}

/**
 * FR-009 / US-05.7 / FR-016: OAuth is never enabled in release 1 (O-05-1). No
 * OAuth exchange exists in this build: the release guard denies first and the
 * handlers also refuse, so no state, PKCE, nonce or callback value can reach a
 * session or mint an application JWT, whatever the profile says. Enabling it
 * needs an accepted ADR superseding SECURITY_SPEC 1.6 and a real
 * NestJS-mediated state/PKCE/nonce binding.
 */
@ApiTags('Auth ceremonies')
@ApiNotFoundResponse({ description: 'RELEASE.OPERATION.DISABLED' })
@Controller('auth/oauth')
@CeremonyOperation('BP-IDENTITY-OAUTH-001')
@UseGuards(CeremonyReleaseGuard)
@Public()
@AllowWithoutMfa()
@SkipSubscription()
export class OAuthCeremonyController {
  @Post('start')
  @HttpCode(200)
  @ApiOperation({ summary: 'Start an OAuth ceremony (disabled)' })
  @ApiResponse({
    status: 404,
    description: 'RELEASE.OPERATION.DISABLED: always refused; no success body',
  })
  start(@Body() _body: AuthCeremoniesOAuthStartDto): never {
    throw ceremonyOperationDisabledError('BP-IDENTITY-OAUTH-001');
  }

  @Post('callback')
  @HttpCode(200)
  @ApiOperation({ summary: 'Complete an OAuth ceremony (disabled)' })
  @ApiResponse({
    status: 404,
    description: 'RELEASE.OPERATION.DISABLED: always refused; no success body',
  })
  callback(@Body() _body: AuthCeremoniesOAuthCallbackDto): never {
    throw ceremonyOperationDisabledError('BP-IDENTITY-OAUTH-001');
  }
}
