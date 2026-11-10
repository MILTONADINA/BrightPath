import {
  Body,
  Controller,
  HttpCode,
  Inject,
  NotFoundException,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiNoContentResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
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
import { CompleteSetupDto } from './dto/bff-setup.dto';
import {
  CeremonyIdempotencyKeyGuard,
  ApiIdempotencyKey,
} from './auth-ceremony-idempotency.guard';

/**
 * Invitation setup (BP-IDENTITY-RECOVERY-001). Anonymous ceremony behind the
 * same-origin intake proof; registered only while BFF_WEB_SESSION_ENABLED=true.
 * It issues no session: the user signs in after setting the password.
 */
@ApiTags('Auth')
@SkipSubscription()
@Controller('auth/setup')
export class AuthSetupController {
  constructor(
    @Inject(BFF_WEB_SESSION_RUNTIME)
    private readonly runtime: BffWebSessionRuntime | null,
  ) {}

  private live(): BffWebSessionRuntime {
    if (!this.runtime) throw new NotFoundException();
    return this.runtime;
  }

  @Post('complete')
  @Public()
  @SecretIdempotencyBody()
  @BffRoute('login')
  @HttpCode(204)
  @UseGuards(CeremonyIdempotencyKeyGuard)
  @ApiIdempotencyKey()
  @Throttle({ long: { ttl: 60000, limit: 10 } })
  @ApiOperation({
    summary: 'Complete invitation setup with the initial password',
  })
  @ApiNoContentResponse({ description: 'Password set; sign in again.' })
  @BffSessionApiErrors(400, 403, 429)
  async complete(@Body() dto: CompleteSetupDto): Promise<void> {
    await this.live().setup.complete(dto.invitationToken, dto.password);
  }
}
