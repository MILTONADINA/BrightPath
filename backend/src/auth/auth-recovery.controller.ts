import {
  Body,
  Controller,
  HttpCode,
  Inject,
  NotFoundException,
  Post,
} from '@nestjs/common';
import {
  ApiAcceptedResponse,
  ApiNoContentResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { SkipSubscription } from '../common/decorators/skip-subscription.decorator';
import { SecretIdempotencyBody } from '../common/secret-idempotency-body.decorator';
import { BffRoute } from './bff-route-mode.decorator';
import { BffSessionApiErrors } from './bff-web-session.swagger';
import {
  BFF_WEB_SESSION_RUNTIME,
  type BffWebSessionRuntime,
} from './bff-web-session.runtime';
import { Public } from './public.decorator';
import {
  CompleteRecoveryDto,
  RequestRecoveryDto,
} from './dto/bff-recovery.dto';

/**
 * Password recovery ceremony (BP-IDENTITY-RECOVERY-001, ADR-005). Anonymous
 * ceremony routes behind the same-origin intake proof. Registered by AuthModule
 * only when BFF_WEB_SESSION_ENABLED=true; otherwise they answer 404. Both routes
 * stay under the idempotency interceptor: SECURITY_SPEC 1.5 exempts only the
 * web-session login, refresh and logout routes.
 */
@ApiTags('Auth')
@SkipSubscription()
@Controller('auth/recovery')
export class AuthRecoveryController {
  constructor(
    @Inject(BFF_WEB_SESSION_RUNTIME)
    private readonly runtime: BffWebSessionRuntime | null,
  ) {}

  private live(): BffWebSessionRuntime {
    if (!this.runtime) throw new NotFoundException();
    return this.runtime;
  }

  @Post('request')
  @Public()
  @BffRoute('login')
  @HttpCode(202)
  @Throttle({ long: { ttl: 60000, limit: 10 } })
  @ApiOperation({
    summary: 'Request password recovery (identical answer for every address)',
  })
  @ApiAcceptedResponse({ description: 'Request accepted; no account signal.' })
  @BffSessionApiErrors(400, 403, 429)
  async request(@Body() dto: RequestRecoveryDto): Promise<void> {
    await this.live().recovery.request(dto.email);
  }

  @Post('complete')
  @Public()
  @BffRoute('login')
  @SecretIdempotencyBody()
  @HttpCode(204)
  @Throttle({ long: { ttl: 60000, limit: 10 } })
  @ApiOperation({
    summary: 'Complete password recovery; revokes all portal sessions',
  })
  @ApiNoContentResponse({ description: 'Password set; sign in again.' })
  @BffSessionApiErrors(400, 403, 429)
  async complete(@Body() dto: CompleteRecoveryDto): Promise<void> {
    await this.live().recovery.complete(dto.tokenHash, dto.password);
  }
}
