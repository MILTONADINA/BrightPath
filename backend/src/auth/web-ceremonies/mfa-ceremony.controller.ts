import {
  Body,
  Controller,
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
  WebCeremonyMfaEnrolmentDto,
  WebCeremonyMfaEnrollDto,
  WebCeremonyMfaReplaceDto,
  WebCeremonyMfaVerifyDto,
  WebCeremonyMfaVerifyResultDto,
} from './dto/web-ceremony-mfa.dto';
import type { MfaEnrolment } from './mfa-ceremony.helper';
import {
  WEB_CEREMONIES_RUNTIME,
  type WebCeremoniesRuntime,
} from './web-ceremonies.runtime';
import {
  CEREMONY_THROTTLE,
  WebCeremonyApiErrors,
} from './web-ceremonies.swagger';

const enrolment = (e: MfaEnrolment): WebCeremonyMfaEnrolmentDto => ({
  factor_ref: e.factorRef,
  otpauth_uri: e.otpauthUri,
  expires_at: e.expiresAt.toISOString(),
});

/**
 * Feature 42 TOTP enrol / verify / replace, bound to the exact current BFF
 * session and principal (BffRoute('principal'): cookie, CSRF, Origin and
 * Fetch Metadata are checked and the principal is live-revalidated before the
 * handler). Same registration switches as the other ceremony controllers.
 * SkipIdempotency: the cookie-keyed caller is invisible to the interceptor;
 * replay safety is the enrolment intent_id and the single-use binding CAS.
 */
@ApiTags('Auth')
@SkipSubscription()
@SkipIdempotency()
@AllowWithoutMfa()
@UseGuards(SupabaseGuard)
@ApiCookieAuth(BFF_SESSION_SECURITY)
@Controller('auth/web-session/mfa')
export class WebSessionMfaCeremonyController {
  constructor(
    @Inject(WEB_CEREMONIES_RUNTIME)
    private readonly runtime: WebCeremoniesRuntime | null,
  ) {}

  private live(): WebCeremoniesRuntime {
    if (!this.runtime) throw new NotFoundException();
    return this.runtime;
  }

  @Post('enroll')
  @BffRoute('principal')
  @HttpCode(200)
  @Throttle(CEREMONY_THROTTLE)
  @ApiOperation({ summary: 'Start TOTP enrolment for the current session' })
  @ApiOkResponse({ type: WebCeremonyMfaEnrolmentDto })
  @WebCeremonyApiErrors(400, 401, 403, 409, 429, 503)
  async enroll(
    @Body() dto: WebCeremonyMfaEnrollDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<WebCeremonyMfaEnrolmentDto> {
    const runtime = this.live();
    const ctx = await resolveCeremonyContext(runtime.context, req);
    res.set(BFF_PRIVATE_HEADERS);
    return enrolment(await runtime.mfa.enroll(ctx, dto.intent_id));
  }

  @Post('replace')
  @BffRoute('principal')
  @HttpCode(200)
  @Throttle(CEREMONY_THROTTLE)
  @ApiOperation({
    summary: 'Start replacing an active factor (needs FACTOR_CHANGE elevation)',
  })
  @ApiOkResponse({ type: WebCeremonyMfaEnrolmentDto })
  @WebCeremonyApiErrors(400, 401, 403, 404, 409, 429, 503)
  async replace(
    @Body() dto: WebCeremonyMfaReplaceDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<WebCeremonyMfaEnrolmentDto> {
    const runtime = this.live();
    const ctx = await resolveCeremonyContext(runtime.context, req);
    res.set(BFF_PRIVATE_HEADERS);
    return enrolment(
      await runtime.mfa.replace(ctx, dto.factor_ref, dto.intent_id),
    );
  }

  @Post('verify')
  @BffRoute('principal')
  @HttpCode(200)
  @Throttle(CEREMONY_THROTTLE)
  @ApiOperation({
    summary: 'Verify a TOTP code and activate the pending factor',
  })
  @ApiOkResponse({ type: WebCeremonyMfaVerifyResultDto })
  @WebCeremonyApiErrors(400, 401, 403, 404, 409, 429, 503)
  async verify(
    @Body() dto: WebCeremonyMfaVerifyDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<WebCeremonyMfaVerifyResultDto> {
    const runtime = this.live();
    const ctx = await resolveCeremonyContext(runtime.context, req);
    const result = await runtime.mfa.verify(ctx, dto.factor_ref, dto.code);
    res.set(BFF_PRIVATE_HEADERS);
    // A replacement revoked every session, this one included.
    let csrfToken: string | null = null;
    if (result.sessionsRevoked)
      res.setHeader('Set-Cookie', runtime.policy.clearCookie());
    else csrfToken = writeMfaHandleCookie(ctx, runtime.policy, res);
    const sessions_revoked = result.sessionsRevoked;
    return csrfToken === null
      ? { status: result.status, sessions_revoked }
      : { status: result.status, sessions_revoked, csrfToken };
  }
}
