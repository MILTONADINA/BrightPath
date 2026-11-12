import {
  Body,
  Controller,
  HttpCode,
  Inject,
  NotFoundException,
  Post,
  Req,
  Res,
  UsePipes,
  ValidationPipe,
} from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { Request, Response } from 'express';
import { SkipSubscription } from '../../common/decorators/skip-subscription.decorator';
import { SkipIdempotency } from '../../common/skip-idempotency.decorator';
import { BffSessionStatusDto } from '../dto/bff-web-session.dto';
import { issueSession } from '../bff-web-session.response';
import { BffRoute } from '../bff-route-mode.decorator';
import type { BffWebSessionRuntime } from '../bff-web-session.runtime';
import { BFF_WEB_SESSION_RUNTIME } from '../bff-web-session.runtime';
import { Public } from '../public.decorator';
import {
  WebCeremonyProviderCallbackDto,
  WebCeremonyProviderStartDto,
  WebCeremonyProviderStartResultDto,
} from './dto/web-ceremony-provider.dto';
import { requestCreationFacts } from './session-creation.gate';
import { WEB_CEREMONIES_RUNTIME, type WebCeremoniesRuntime } from './web-ceremonies.runtime';
import { CEREMONY_THROTTLE, WebCeremonyApiErrors } from './web-ceremonies.swagger';

/**
 * Feature 42 FR-001 / US-42.1 provider start/callback (OAuth, passkey, magic
 * link, OTP). All four are DISABLED (OWNER-IDENTITY-001): both routes answer
 * 404 RELEASE.OPERATION.DISABLED before any provider call, invalidate any
 * attempt named by the presented state, set no cookie, create no session and
 * emit `disabled ceremony invocation`. The controller never holds a PKCE
 * verifier or in-flight browser key (where those live between start and
 * callback is an open question), so even a mis-enabled ceremony fails closed
 * on the verifier/flight comparison.
 */
@ApiTags('Auth')
@SkipSubscription()
@SkipIdempotency()
@UsePipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }))
@Controller('auth/web-session/provider')
export class ProviderCeremonyController {
  constructor(
    @Inject(WEB_CEREMONIES_RUNTIME)
    private readonly runtime: WebCeremoniesRuntime | null,
    @Inject(BFF_WEB_SESSION_RUNTIME)
    private readonly bff: BffWebSessionRuntime | null,
  ) {}

  private live(): { runtime: WebCeremoniesRuntime; bff: BffWebSessionRuntime } {
    if (!this.runtime || !this.bff) throw new NotFoundException();
    return { runtime: this.runtime, bff: this.bff };
  }

  @Post('start')
  @Public()
  @BffRoute('login')
  @HttpCode(200)
  @Throttle(CEREMONY_THROTTLE)
  @ApiOperation({ summary: 'Start a provider ceremony (all disabled: 404)' })
  @ApiOkResponse({ type: WebCeremonyProviderStartResultDto })
  @WebCeremonyApiErrors(400, 401, 403, 404, 429, 503)
  async start(
    @Body() dto: WebCeremonyProviderStartDto,
    @Req() req: Request,
  ): Promise<WebCeremonyProviderStartResultDto> {
    const { runtime } = this.live();
    const origin = typeof req.headers.origin === 'string' ? req.headers.origin : undefined;
    const started = await runtime.providerFlow.start(dto.ceremony, dto.redirect, '', origin);
    return { authorize_url: started.authorizeUrl };
  }

  @Post('callback')
  @Public()
  @BffRoute('login')
  @HttpCode(200)
  @Throttle(CEREMONY_THROTTLE)
  @ApiOperation({ summary: 'Complete a provider ceremony (all disabled: 404)' })
  @ApiOkResponse({ type: BffSessionStatusDto })
  @WebCeremonyApiErrors(400, 401, 403, 404, 429, 503)
  async callback(
    @Body() dto: WebCeremonyProviderCallbackDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<BffSessionStatusDto> {
    const { runtime, bff } = this.live();
    const origin = typeof req.headers.origin === 'string' ? req.headers.origin : '';
    const session = await runtime.providerFlow.callback(
      {
        ceremony: dto.ceremony,
        state: dto.state,
        code: dto.code,
        redirect: dto.redirect,
        origin,
        verifier: '',
        flightKey: '',
      },
      requestCreationFacts(runtime.policy, req),
    );
    // Reached only after the FR-006 gate and live principal resolution.
    return issueSession(bff, session, res);
  }
}
