import {
  Body,
  Controller,
  HttpCode,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiAcceptedResponse,
  ApiBadRequestResponse,
  ApiConflictResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiServiceUnavailableResponse,
  ApiTags,
  ApiTooManyRequestsResponse,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { Request } from 'express';
import { clientAddressKey } from '../common/guards/client-address-key.helper';
import { SkipSubscription } from '../common/decorators/skip-subscription.decorator';
import { AllowWithoutMfa } from '../auth/allow-without-mfa.decorator';
import { Public } from '../auth/public.decorator';
import {
  CeremonyOperation,
  CeremonyReleaseGuard,
} from './ceremony-release.guard';
import {
  AuthCeremoniesCompleteLinkDto,
  AuthCeremoniesLinkCompletedDto,
  AuthCeremoniesRecoveryAcceptedDto,
  AuthCeremoniesRequestRecoveryDto,
} from './dto/auth-ceremonies-recovery.dto';
import {
  ceremonyRefused,
  RecoveryCompletionService,
} from './recovery-completion.service';
import {
  type CeremonyRequestContext,
  RecoveryService,
} from './recovery.service';

/** Exact Origin binding: a link completed from another origin is refused. */
function context(req: Request): CeremonyRequestContext {
  const origin = req.get('origin');
  if (!origin) throw ceremonyRefused();
  return { origin, source: clientAddressKey(req) };
}

/**
 * FR-003 / FR-011 / US-05.3: NestJS-mediated recovery and initial-setup
 * ceremonies. PRE_PRINCIPAL class. Admitted only when the profile lists
 * BP-IDENTITY-RECOVERY-001 and BFF_WEB_SESSION_ENABLED and
 * BFF_CEREMONIES_ENABLED are both true; otherwise RELEASE.OPERATION.DISABLED.
 */
@ApiTags('Auth ceremonies')
@ApiNotFoundResponse({ description: 'RELEASE.OPERATION.DISABLED' })
@ApiServiceUnavailableResponse({ description: 'AUTH.CEREMONY.UNAVAILABLE' })
@ApiTooManyRequestsResponse({ description: 'Generic budget refusal' })
@Controller('auth')
@CeremonyOperation('BP-IDENTITY-RECOVERY-001')
@UseGuards(CeremonyReleaseGuard)
@Public()
@AllowWithoutMfa()
@SkipSubscription()
export class RecoveryController {
  constructor(
    private readonly recovery: RecoveryService,
    private readonly completion: RecoveryCompletionService,
  ) {}

  @Post('recovery/request')
  @HttpCode(202)
  @Throttle({ long: { limit: 10, ttl: 60_000 } })
  @ApiOperation({ summary: 'Request a recovery link (identity-opaque)' })
  @ApiAcceptedResponse({ type: AuthCeremoniesRecoveryAcceptedDto })
  request(
    @Req() req: Request,
    @Body() body: AuthCeremoniesRequestRecoveryDto,
  ): Promise<{ accepted: true }> {
    return this.recovery.request(body.email, context(req));
  }

  @Post('recovery/complete')
  @HttpCode(200)
  @Throttle({ long: { limit: 10, ttl: 60_000 } })
  @ApiOperation({ summary: 'Complete a recovery link and end every session' })
  @ApiOkResponse({ type: AuthCeremoniesLinkCompletedDto })
  @ApiBadRequestResponse({ description: 'AUTH.CEREMONY.REFUSED (generic)' })
  @ApiConflictResponse({ description: 'AUTH.CEREMONY.CONFLICT' })
  completeRecovery(
    @Req() req: Request,
    @Body() body: AuthCeremoniesCompleteLinkDto,
  ) {
    return this.completion.complete('recovery', body, context(req));
  }

  @Post('setup/complete')
  @HttpCode(200)
  @Throttle({ long: { limit: 10, ttl: 60_000 } })
  @ApiOperation({ summary: 'Set the initial password from a setup link' })
  @ApiOkResponse({ type: AuthCeremoniesLinkCompletedDto })
  @ApiBadRequestResponse({ description: 'AUTH.CEREMONY.REFUSED (generic)' })
  @ApiConflictResponse({ description: 'AUTH.CEREMONY.CONFLICT' })
  completeSetup(
    @Req() req: Request,
    @Body() body: AuthCeremoniesCompleteLinkDto,
  ) {
    return this.completion.complete('setup', body, context(req));
  }
}
