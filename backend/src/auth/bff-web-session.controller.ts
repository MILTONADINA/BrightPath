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
  UnauthorizedException,
  UseGuards,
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
import { AUTH_LOGIN_BUDGET } from '../common/abuse-budget/abuse-budget-routes.helper';
import { BffRoute } from './bff-route-mode.decorator';
import { Public } from './public.decorator';
import { AllowWithoutMfa } from './allow-without-mfa.decorator';
import { SupabaseGuard } from './supabase.guard';
import { hasValidatedBffPrincipal } from './bff-request-intake.guard';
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
  issueSession,
  principalSummary,
  type BffPrincipal,
} from './bff-web-session.response';
import { BffLoginDto, BffSessionStatusDto } from './dto/bff-web-session.dto';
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
  @Public()
  @BffRoute('login')
  @HttpCode(200)
  // INV-SEC-080: cookie-only calls carry no bearer, so the generic throttler
  // tracks req.ip; its former 10/min `long` override 429'd shared-NAT schools.
  // The durable budgets below own identifier, address (60/60 s) and global.
  @SkipThrottle({ short: true, medium: true, long: true })
  @UseGuards(PasswordLoginBudgetGuard)
  @AbuseBudget(AUTH_LOGIN_BUDGET)
  @ApiOperation({
    summary: 'Portal password login; sets the opaque session cookie',
  })
  @ApiOkResponse({ type: BffSessionStatusDto })
  @BffSessionApiErrors(400, 401, 403, 429, 503)
  async login(
    @Body() dto: BffLoginDto,
    @Res({ passthrough: true }) res: Response,
  ): Promise<BffSessionStatusDto> {
    const runtime = this.live();
    const session = await runtime.lifecycle.passwordLogin(
      dto.email,
      dto.password,
    );
    return issueSession(runtime, session, res);
  }

  @Get('status')
  @AllowWithoutMfa()
  @UseGuards(SupabaseGuard)
  @BffRoute('principal')
  @BffSessionRouteDoc('Current portal principal and session CSRF value')
  @ApiOkResponse({ type: BffSessionStatusDto })
  @BffSessionApiErrors(401, 403, 429)
  status(@Req() req: Request): BffSessionStatusDto {
    const runtime = this.live();
    const handle = sessionHandleOf(runtime, req);
    if (!hasValidatedBffPrincipal(req)) throw new UnauthorizedException();
    return {
      principal: principalSummary(req.user as BffPrincipal),
      csrfToken: runtime.policy.csrfToken(handle),
    };
  }

  @Post('refresh')
  @Public()
  @BffRoute('handle')
  @HttpCode(200)
  @BffSessionRouteDoc('Rotate the session handle (old handle is dead)')
  @ApiOkResponse({ type: BffSessionStatusDto })
  @BffSessionApiErrors(401, 403, 429)
  async refresh(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<BffSessionStatusDto> {
    const runtime = this.live();
    const session = await runtime.lifecycle.refresh(
      sessionHandleOf(runtime, req),
    );
    return issueSession(runtime, session, res);
  }

  @Post('logout')
  @Public()
  @BffRoute('handle')
  @HttpCode(204)
  @BffSessionRouteDoc('Revoke this portal session and clear the cookie')
  @ApiNoContentResponse({ description: 'Session revoked; cookie cleared' })
  @BffSessionApiErrors(401, 403, 429)
  async logout(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<void> {
    const runtime = this.live();
    await runtime.lifecycle.logout(sessionHandleOf(runtime, req));
    res.setHeader('Set-Cookie', runtime.policy.clearCookie());
  }
}
