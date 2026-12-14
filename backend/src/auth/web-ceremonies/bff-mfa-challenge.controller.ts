import {
  Body,
  Controller,
  Get,
  HttpCode,
  Inject,
  NotFoundException,
  Post,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import {
  ApiCookieAuth,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { Request, Response } from 'express';
import { SkipSubscription } from '../../common/decorators/skip-subscription.decorator';
import { SkipIdempotency } from '../../common/skip-idempotency.decorator';
import { AllowWithoutMfa } from '../allow-without-mfa.decorator';
import { BFF_PRIVATE_HEADERS } from '../bff-http-policy.helper';
import { BffRoute } from '../bff-route-mode.decorator';
import { BFF_SESSION_SECURITY } from '../bff-web-session.swagger';
import { SupabaseGuard } from '../supabase.guard';
import { resolveCeremonyContext } from './ceremony-context.helper';
import { writeMfaHandleCookie } from './mfa-handle-rotation.helper';
import {
  WebCeremonyMfaChallengeDto,
  WebCeremonyMfaChallengeResultDto,
  WebCeremonyMfaFactorDto,
} from './dto/web-ceremony-mfa.dto';
import {
  WEB_CEREMONIES_RUNTIME,
  type WebCeremoniesRuntime,
} from './web-ceremonies.runtime';
import {
  CEREMONY_THROTTLE,
  WebCeremonyApiErrors,
} from './web-ceremonies.swagger';

@ApiTags('Auth')
@SkipSubscription()
@SkipIdempotency()
@AllowWithoutMfa()
@UseGuards(SupabaseGuard)
@ApiCookieAuth(BFF_SESSION_SECURITY)
@Controller('auth/web-session/mfa')
export class BffMfaChallengeController {
  constructor(
    @Inject(WEB_CEREMONIES_RUNTIME)
    private readonly runtime: WebCeremoniesRuntime | null,
  ) {}

  private live(): WebCeremoniesRuntime {
    if (!this.runtime) throw new NotFoundException();
    return this.runtime;
  }

  @Get('factors')
  @BffRoute('principal')
  @Throttle(CEREMONY_THROTTLE)
  @ApiOperation({
    summary: 'List own active factor references for TOTP challenge',
  })
  @ApiOkResponse({ type: WebCeremonyMfaFactorDto, isArray: true })
  @WebCeremonyApiErrors(401, 403, 429, 503)
  async factors(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<WebCeremonyMfaFactorDto[]> {
    const runtime = this.live();
    const ctx = await resolveCeremonyContext(runtime.context, req);
    res.set(BFF_PRIVATE_HEADERS);
    return runtime.mfa.factors(ctx);
  }

  @Post('challenge')
  @BffRoute('principal')
  @HttpCode(200)
  @Throttle(CEREMONY_THROTTLE)
  @ApiOperation({
    summary:
      'Verify provider TOTP for current-session MFA assurance (15 minutes)',
  })
  @ApiOkResponse({ type: WebCeremonyMfaChallengeResultDto })
  @WebCeremonyApiErrors(400, 401, 403, 429, 503)
  async challenge(
    @Body() dto: WebCeremonyMfaChallengeDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<WebCeremonyMfaChallengeResultDto> {
    const runtime = this.live();
    const ctx = await resolveCeremonyContext(runtime.context, req);
    await runtime.mfa.challenge(ctx, dto.factor_ref, dto.code);
    const csrfToken = writeMfaHandleCookie(ctx, runtime.policy, res);
    res.set(BFF_PRIVATE_HEADERS);
    return {
      status: 'VERIFIED',
      ...(csrfToken === null ? {} : { csrfToken }),
    };
  }
}
