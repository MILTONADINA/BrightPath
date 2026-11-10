import {
  Controller,
  Get,
  Inject,
  NotFoundException,
  Req,
  UnauthorizedException,
} from '@nestjs/common';
import {
  ApiCookieAuth,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import type { Request } from 'express';
import { SkipSubscription } from '../common/decorators/skip-subscription.decorator';
import { SkipIdempotency } from '../common/skip-idempotency.decorator';
import { BffRoute } from './bff-route-mode.decorator';
import { Public } from './public.decorator';
import {
  BffSessionApiErrors,
  BFF_SESSION_SECURITY,
} from './bff-web-session.swagger';
import {
  BFF_WEB_SESSION_RUNTIME,
  type BffWebSessionRuntime,
} from './bff-web-session.runtime';
import { BffCsrfDto } from './dto/bff-web-session.dto';

/**
 * Read-only CSRF re-obtain for a live portal session (ADR-005). After a reload
 * whose provider access token expired, status is 401 but the cookie session is
 * still refreshable; the browser reads its session-bound CSRF here, then
 * rotates. Registered by AuthModule with the other web-session routes only.
 */
@ApiTags('Auth')
@SkipSubscription()
@SkipIdempotency()
@Controller('auth/web-session')
export class BffWebSessionCsrfController {
  constructor(
    @Inject(BFF_WEB_SESSION_RUNTIME)
    private readonly runtime: BffWebSessionRuntime | null,
  ) {}

  @Get('csrf')
  @Public()
  @BffRoute('handle')
  @ApiCookieAuth(BFF_SESSION_SECURITY)
  @ApiOperation({
    summary:
      'Session-bound CSRF value for the live portal session (no provider call)',
  })
  @ApiOkResponse({ type: BffCsrfDto })
  @BffSessionApiErrors(401, 403, 429)
  async csrf(@Req() req: Request): Promise<BffCsrfDto> {
    if (!this.runtime) throw new NotFoundException();
    const handle = this.runtime.policy.sessionHandle(req);
    if (handle === null) throw new UnauthorizedException();
    await this.runtime.lifecycle.verify(handle);
    return { csrfToken: this.runtime.policy.csrfToken(handle) };
  }
}
