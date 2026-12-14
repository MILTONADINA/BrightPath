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
import { prerequisiteBinding } from '../../release-authority/control-plane-prerequisite-binding.helper';
import { elevationRequired } from './ceremony-errors.helper';
import { writeMfaHandleCookie } from './mfa-handle-rotation.helper';
import {
  WebCeremonyElevateDto,
  WebCeremonyElevationDto,
} from './dto/web-ceremony-mfa.dto';
import {
  WEB_CEREMONIES_RUNTIME,
  type WebCeremoniesRuntime,
} from './web-ceremonies.runtime';
import {
  CEREMONY_THROTTLE,
  WebCeremonyApiErrors,
} from './web-ceremonies.swagger';

/**
 * Feature 42 FR-014 step-up: a fresh current password plus TOTP on an active
 * factor creates one purpose-bound, 15-minute elevation for the exact current
 * session. No other proof can: the DTO admits no method/biometric/assertion
 * field (forbidNonWhitelisted) and the ceremony records only PASSWORD_TOTP.
 * SkipIdempotency: cookie-keyed caller; a replayed TOTP step is denied and a
 * re-grant only replaces the single active (session, purpose) elevation.
 */
@ApiTags('Auth')
@SkipSubscription()
@SkipIdempotency()
@UseGuards(SupabaseGuard)
@ApiCookieAuth(BFF_SESSION_SECURITY)
@Controller('auth/web-session')
export class ElevationCeremonyController {
  constructor(
    @Inject(WEB_CEREMONIES_RUNTIME)
    private readonly runtime: WebCeremoniesRuntime | null,
  ) {}

  @AllowWithoutMfa()
  @Post('elevate')
  @BffRoute('principal')
  @HttpCode(200)
  @Throttle(CEREMONY_THROTTLE)
  @ApiOperation({
    summary: 'Step up with password + TOTP for one purpose (15 minutes)',
  })
  @ApiOkResponse({ type: WebCeremonyElevationDto })
  @WebCeremonyApiErrors(400, 401, 403, 429, 503)
  async elevate(
    @Body() dto: WebCeremonyElevateDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<WebCeremonyElevationDto> {
    if (!this.runtime) throw new NotFoundException();
    if (dto.bound_operation !== undefined && !prerequisiteBinding(dto))
      throw elevationRequired();
    const ctx = await resolveCeremonyContext(this.runtime.context, req);
    const granted = await this.runtime.elevation.elevate(
      ctx,
      dto.purpose,
      { password: dto.password, factorRef: dto.factor_ref, code: dto.code },
      dto.idempotency_key === undefined && dto.evidence_digest === undefined
        ? null
        : {
            idempotencyKey: dto.idempotency_key ?? '',
            evidenceDigest: dto.evidence_digest ?? '',
          },
    );
    res.set(BFF_PRIVATE_HEADERS);
    const csrfToken = writeMfaHandleCookie(ctx, this.runtime.policy, res);
    return {
      purpose: dto.purpose,
      expires_at: granted.expiresAt.toISOString(),
      ...(csrfToken === null ? {} : { csrfToken }),
    };
  }
}
