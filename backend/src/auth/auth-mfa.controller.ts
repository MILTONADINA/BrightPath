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
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { Request, Response } from 'express';
import { SkipSubscription } from '../common/decorators/skip-subscription.decorator';
import { SecretIdempotencyBody } from '../common/secret-idempotency-body.decorator';
import { SkipIdempotency } from '../common/skip-idempotency.decorator';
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
import {
  EnrolledMfaFactorDto,
  MfaChallengeDto,
  RemoveMfaFactorDto,
} from './dto/bff-mfa.dto';
import {
  ApiIdempotencyKey,
  CeremonyIdempotencyKeyGuard,
} from './auth-ceremony-idempotency.guard';

const LIMIT = { long: { ttl: 60000, limit: 10 } };

/**
 * Provider-owned TOTP on the BFF session (FR-004, BP-IDENTITY-MFA-001).
 * Cookie + CSRF authenticated; registered only while BFF_WEB_SESSION_ENABLED=true.
 * Enrolment is never replayed from the idempotency cache because its response
 * carries factor material. Step-up lives in AuthElevationController.
 */
@ApiTags('Auth')
@SkipSubscription()
@Controller('auth/mfa')
export class AuthMfaController {
  constructor(
    @Inject(BFF_WEB_SESSION_RUNTIME)
    private readonly runtime: BffWebSessionRuntime | null,
  ) {}

  private live(): BffWebSessionRuntime {
    if (!this.runtime) throw new NotFoundException();
    return this.runtime;
  }

  @Post('enroll')
  @BffRoute('principal')
  @AllowWithoutMfa()
  @SkipIdempotency()
  @HttpCode(201)
  @UseGuards(CeremonyIdempotencyKeyGuard)
  @ApiIdempotencyKey()
  @Throttle(LIMIT)
  @ApiCookieAuth(BFF_SESSION_SECURITY)
  @ApiOperation({
    summary: 'Enrol a TOTP factor; factor material is returned once',
  })
  @ApiCreatedResponse({ type: EnrolledMfaFactorDto })
  @BffSessionApiErrors(400, 401, 403, 409, 429)
  async enroll(@Req() req: Request): Promise<EnrolledMfaFactorDto> {
    const runtime = this.live();
    return runtime.mfa.enroll(principalHandle(runtime, req));
  }

  @Post('challenge')
  @BffRoute('principal')
  @AllowWithoutMfa()
  @SecretIdempotencyBody()
  @HttpCode(204)
  @UseGuards(CeremonyIdempotencyKeyGuard)
  @ApiIdempotencyKey()
  @Throttle(LIMIT)
  @ApiCookieAuth(BFF_SESSION_SECURITY)
  @ApiOperation({ summary: 'Verify a TOTP code and rotate to an aal2 session' })
  @ApiNoContentResponse({
    description: 'Second factor verified; cookie rotated.',
  })
  @BffSessionApiErrors(400, 401, 403, 429)
  async challenge(
    @Body() dto: MfaChallengeDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<void> {
    const runtime = this.live();
    const session = await runtime.mfa.challenge(
      principalHandle(runtime, req),
      dto.code,
    );
    issueSession(runtime, session, res);
  }

  @Post('remove')
  @BffRoute('principal')
  @AllowWithoutMfa()
  @HttpCode(204)
  @UseGuards(CeremonyIdempotencyKeyGuard)
  @ApiIdempotencyKey()
  @Throttle(LIMIT)
  @ApiCookieAuth(BFF_SESSION_SECURITY)
  @ApiOperation({
    summary: 'Remove a TOTP factor under fresh elevation; ends all sessions',
  })
  @ApiNoContentResponse({ description: 'Factor removed; sessions ended.' })
  @BffSessionApiErrors(400, 401, 403, 429)
  async remove(
    @Body() dto: RemoveMfaFactorDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<void> {
    const runtime = this.live();
    await runtime.mfa.remove(principalHandle(runtime, req), dto.factorId);
    res.setHeader('Set-Cookie', runtime.policy.clearCookie());
  }
}
