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
  ApiNoContentResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { Request, Response } from 'express';
import { SkipSubscription } from '../common/decorators/skip-subscription.decorator';
import { SecretIdempotencyBody } from '../common/secret-idempotency-body.decorator';
import { AllowWithoutMfa } from './allow-without-mfa.decorator';
import { BffRoute } from './bff-route-mode.decorator';
import {
  BffSessionApiErrors,
  BFF_SESSION_SECURITY,
} from './bff-web-session.swagger';
import {
  BFF_WEB_SESSION_RUNTIME,
  type BffWebSessionRuntime,
} from './bff-web-session.runtime';
import { issueSession } from './bff-web-session.response';
import { principalHandle } from './bff-principal-handle.helper';
import { ElevateSessionDto } from './dto/bff-mfa.dto';
import {
  ApiIdempotencyKey,
  CeremonyIdempotencyKeyGuard,
} from './auth-ceremony-idempotency.guard';

/**
 * Step-up elevation (BP-SESSION-ELEVATE-001, FR-004): fresh password plus a
 * TOTP code, bound to the BFF session for 15 minutes via provider amr claims.
 * Cookie + CSRF authenticated; registered only while BFF_WEB_SESSION_ENABLED=true.
 */
@ApiTags('Auth')
@SkipSubscription()
@Controller('auth/session')
export class AuthElevationController {
  constructor(
    @Inject(BFF_WEB_SESSION_RUNTIME)
    private readonly runtime: BffWebSessionRuntime | null,
  ) {}

  private live(): BffWebSessionRuntime {
    if (!this.runtime) throw new NotFoundException();
    return this.runtime;
  }

  @Post('elevate')
  @BffRoute('principal')
  @AllowWithoutMfa()
  @SecretIdempotencyBody()
  @HttpCode(204)
  @UseGuards(CeremonyIdempotencyKeyGuard)
  @ApiIdempotencyKey()
  @Throttle({ long: { ttl: 60000, limit: 10 } })
  @ApiCookieAuth(BFF_SESSION_SECURITY)
  @ApiOperation({
    summary: 'Elevate the session: fresh password plus TOTP, 15 minutes',
  })
  @ApiNoContentResponse({ description: 'Elevated; cookie rotated.' })
  @BffSessionApiErrors(400, 401, 403, 429)
  async elevate(
    @Body() dto: ElevateSessionDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<void> {
    const runtime = this.live();
    const session = await runtime.mfa.elevate(
      principalHandle(runtime, req),
      dto.password,
      dto.code,
    );
    issueSession(runtime, session, res);
  }
}
