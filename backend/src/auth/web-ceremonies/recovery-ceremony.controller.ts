import {
  Body,
  Controller,
  HttpCode,
  Inject,
  NotFoundException,
  Post,
  Req,
  UsePipes,
  ValidationPipe,
} from '@nestjs/common';
import {
  ApiAcceptedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { Request } from 'express';
import { SkipSubscription } from '../../common/decorators/skip-subscription.decorator';
import { SkipIdempotency } from '../../common/skip-idempotency.decorator';
import { BffRoute } from '../bff-route-mode.decorator';
import { Public } from '../public.decorator';
import {
  IDENTITY_OPAQUE_MESSAGE,
  LINK_COMPLETED_MESSAGE,
  type LinkCeremony,
} from './ceremony-catalogue';
import {
  WebCeremonyAcceptedDto,
  WebCeremonyCompletedDto,
  WebCeremonyLinkCompleteDto,
  WebCeremonyRecoveryStartDto,
} from './dto/web-ceremony-link.dto';
import {
  WEB_CEREMONIES_RUNTIME,
  type WebCeremoniesRuntime,
} from './web-ceremonies.runtime';
import { CEREMONY_THROTTLE, WebCeremonyApiErrors } from './web-ceremonies.swagger';

/**
 * Feature 42 identity-opaque recovery and setup (FR-001, FR-014).
 * Registered only when BFF_WEB_SESSION_ENABLED and BFF_CEREMONIES_ENABLED are
 * both true; otherwise these paths do not exist (404) and set no cookie.
 * BffRoute('login'): anonymous same-origin proof (exact Origin + Fetch
 * Metadata) before the handler. No route here issues a session or a cookie.
 *
 * SkipIdempotency: anonymous callers would share one interceptor namespace;
 * replay safety is the link's own single-use CAS plus intent_id
 * reconciliation (a replay of the completed intent returns the same 200).
 */
@ApiTags('Auth')
@SkipSubscription()
@SkipIdempotency()
@UsePipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }))
@Controller('auth/web-session')
export class RecoveryCeremonyController {
  constructor(
    @Inject(WEB_CEREMONIES_RUNTIME)
    private readonly runtime: WebCeremoniesRuntime | null,
  ) {}

  private live(): WebCeremoniesRuntime {
    if (!this.runtime) throw new NotFoundException();
    return this.runtime;
  }

  @Post('recovery/start')
  @Public()
  @BffRoute('login')
  @HttpCode(202)
  @Throttle(CEREMONY_THROTTLE)
  @ApiOperation({ summary: 'Request a password recovery link (identity-opaque)' })
  @ApiAcceptedResponse({ type: WebCeremonyAcceptedDto })
  @WebCeremonyApiErrors(400, 403, 429, 503)
  async startRecovery(
    @Body() dto: WebCeremonyRecoveryStartDto,
  ): Promise<WebCeremonyAcceptedDto> {
    await this.live().recovery.startRecovery(dto.email);
    // Same status and body for existing, unknown, disabled and throttled accounts.
    return { message: IDENTITY_OPAQUE_MESSAGE };
  }

  @Post('recovery/complete')
  @Public()
  @BffRoute('login')
  @HttpCode(200)
  @Throttle(CEREMONY_THROTTLE)
  @ApiOperation({ summary: 'Set a new password from a recovery link' })
  @ApiOkResponse({ type: WebCeremonyCompletedDto })
  @WebCeremonyApiErrors(400, 403, 429, 503)
  completeRecovery(
    @Body() dto: WebCeremonyLinkCompleteDto,
    @Req() req: Request,
  ): Promise<WebCeremonyCompletedDto> {
    return this.complete('PASSWORD_RECOVERY', dto, req);
  }

  @Post('setup/complete')
  @Public()
  @BffRoute('login')
  @HttpCode(200)
  @Throttle(CEREMONY_THROTTLE)
  @ApiOperation({ summary: 'Set the first password from an invitation link' })
  @ApiOkResponse({ type: WebCeremonyCompletedDto })
  @WebCeremonyApiErrors(400, 403, 429, 503)
  completeSetup(
    @Body() dto: WebCeremonyLinkCompleteDto,
    @Req() req: Request,
  ): Promise<WebCeremonyCompletedDto> {
    return this.complete('ACCOUNT_SETUP', dto, req);
  }

  private async complete(
    ceremony: LinkCeremony,
    dto: WebCeremonyLinkCompleteDto,
    req: Request,
  ): Promise<WebCeremonyCompletedDto> {
    // The intake already proved Origin equals the portal origin.
    const origin = typeof req.headers.origin === 'string' ? req.headers.origin : '';
    await this.live().recovery.complete(
      ceremony,
      dto.token,
      dto.new_password,
      dto.intent_id,
      origin,
    );
    return { message: LINK_COMPLETED_MESSAGE };
  }
}
