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
  UseFilters,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import {
  ApiNoContentResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { SkipThrottle } from '@nestjs/throttler';
import type { Request, Response } from 'express';
import { SkipSubscription } from '../common/decorators/skip-subscription.decorator';
import { SkipIdempotency } from '../common/skip-idempotency.decorator';
import { AbuseBudget } from '../common/abuse-budget/abuse-budget.decorator';
import { LoginBudgetReleaseInterceptor } from '../common/session-custody/login-budget-release.interceptor';
import { AUTH_LOGIN_BUDGET } from '../common/abuse-budget/abuse-budget-routes.helper';
import { BffPreprincipalUnavailableFilter } from './bff-preprincipal-unavailable.filter';
import { BffRoute } from './bff-route-mode.decorator';
import { Public } from './public.decorator';
import { AllowWithoutMfa } from './allow-without-mfa.decorator';
import { SupabaseGuard } from './supabase.guard';
import { sessionHandleOf } from './bff-session-handle.helper';
import {
  BffSessionApiErrors,
  BffSessionRouteDoc,
} from './bff-web-session.swagger';
import { CredentialChannels } from '../common/guards/credential-channel.decorator';
import {
  BFF_WEB_SESSION_RUNTIME,
  type BffWebSessionRuntime,
} from './bff-web-session.runtime';
import {
  rotateSession,
  sessionStatus,
  signIn,
} from './bff-web-session.response';
import {
  BffLoginDto,
  BffPreprincipalAnswerDto,
  BffSessionStatusDto,
} from './dto/bff-web-session.dto';
import { PasswordLoginBudgetGuard } from '../auth-ceremonies/password-login-budget.guard';

/**
 * ADR-005 portal session endpoints under `api/v1`; registered only when
 * BFF_WEB_SESSION_ENABLED=true (INV-SEC-035), gated by BffIntakeGate and
 * BFF_SESSION-only (FR-010). SkipIdempotency: callers are known only by the
 * session cookie, so a shared Idempotency-Key must never replay one session's
 * response to another. Login: feature-34 and feature-55 abuse budgets.
 */
@ApiTags('Auth')
@CredentialChannels('BFF_SESSION')
@SkipSubscription()
@SkipIdempotency()
@Controller('auth/web-session')
export class BffWebSessionController {
  constructor(
    @Inject(BFF_WEB_SESSION_RUNTIME)
    private readonly runtime: BffWebSessionRuntime | null,
  ) {}

  private live(): BffWebSessionRuntime {
    if (!this.runtime) throw new NotFoundException();
    return this.runtime;
  }

  @Post('login')
  @UseFilters(BffPreprincipalUnavailableFilter)
  @Public()
  @BffRoute('login')
  @HttpCode(200)
  // INV-SEC-080: cookie-only calls carry no bearer, so the generic throttler
  // tracks req.ip; its former 10/min `long` override 429'd shared-NAT schools.
  // The durable budgets below own identifier, address (60/60 s) and global.
  @SkipThrottle({ short: true, medium: true, long: true })
  @UseGuards(PasswordLoginBudgetGuard)
  @UseInterceptors(LoginBudgetReleaseInterceptor)
  @AbuseBudget(AUTH_LOGIN_BUDGET)
  @ApiOperation({
    summary: 'Portal password login; sets the opaque session cookie',
  })
  @ApiOkResponse({ type: BffPreprincipalAnswerDto })
  @BffSessionApiErrors(400, 401, 403, 429, 503)
  login(
    @Body() dto: BffLoginDto,
    @Res({ passthrough: true }) res: Response,
  ): Promise<BffPreprincipalAnswerDto> {
    return signIn(this.live(), dto, res);
  }

  @Get('status')
  @AllowWithoutMfa()
  @UseGuards(SupabaseGuard)
  @BffRoute('principal')
  @BffSessionRouteDoc('Current portal principal and session CSRF value')
  @ApiOkResponse({ type: BffSessionStatusDto })
  @BffSessionApiErrors(401, 403, 429, 503)
  status(@Req() req: Request): BffSessionStatusDto {
    return sessionStatus(this.live(), req);
  }

  @Post('refresh')
  @UseFilters(BffPreprincipalUnavailableFilter)
  @Public()
  @BffRoute('handle')
  @HttpCode(200)
  @BffSessionRouteDoc('Rotate the session handle (old handle is dead)')
  @ApiOkResponse({ type: BffPreprincipalAnswerDto })
  @BffSessionApiErrors(401, 403, 429, 503)
  refresh(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<BffPreprincipalAnswerDto> {
    const runtime = this.live();
    return rotateSession(runtime, sessionHandleOf(runtime, req), res);
  }

  @Post('logout')
  @UseFilters(BffPreprincipalUnavailableFilter)
  @Public()
  @BffRoute('handle')
  @HttpCode(204)
  @BffSessionRouteDoc('Revoke this portal session and clear the cookie')
  @ApiNoContentResponse({ description: 'Session revoked; cookie cleared' })
  @BffSessionApiErrors(401, 403, 429, 503)
  async logout(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<void> {
    const runtime = this.live();
    await runtime.lifecycle.logout(sessionHandleOf(runtime, req));
    res.setHeader('Set-Cookie', runtime.policy.clearCookie());
  }
}
