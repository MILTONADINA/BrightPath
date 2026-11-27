import {
  Body,
  Controller,
  HttpCode,
  Post,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiOperation,
  ApiServiceUnavailableResponse,
  ApiTags,
  ApiTooManyRequestsResponse,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { ProjectedResponse } from '../common/validation/response-projection';
import { nativeCapabilityScope } from './native-capability-helper';
import type { Response } from 'express';
import type { AuthenticatedRequest } from './authenticated-request.interface';
import { SkipSubscription } from '../common/decorators/skip-subscription.decorator';
import { SkipIdempotency } from '../common/skip-idempotency.decorator';
import { AllowWithoutMfa } from './allow-without-mfa.decorator';
import { AllowPasswordChange } from './allow-password-change.decorator';
import { Public } from './public.decorator';
import { SupabaseGuard } from './supabase.guard';
import { NativeSessionService, nativeDenied } from './native-session.service';
import {
  assertNativeChannel,
  NativeSessionChannelGuard,
} from './native-session-channel-guard';
import { BFF_PRIVATE_HEADERS } from './bff-http-policy.helper';
import {
  NativeBindDto,
  NativeBindResponseDto,
  NativeLogoutDto,
  NativeRevocationDto,
  NativeRevocationResponseDto,
} from './dto/native-session.dto';

@ApiTags('Auth')
@Controller('auth/native/session')
@SkipSubscription()
@AllowWithoutMfa()
@AllowPasswordChange()
@SkipIdempotency() // Capability CAS is its own durable replay contract; no credential-bearing response cache.
@UseGuards(NativeSessionChannelGuard, SupabaseGuard)
@ApiBadRequestResponse({ description: 'Invalid native session DTO.' })
export class NativeSessionController {
  constructor(private readonly sessions: NativeSessionService) {}

  private scope(req: AuthenticatedRequest) {
    if (!req.user?.sub || !req.user.sessionId) throw nativeDenied();
    return {
      userId: req.user.sub,
      tenantId: req.user.tenant_id ?? null,
      providerSessionId: req.user.sessionId,
    };
  }

  @Post('bind')
  @HttpCode(200)
  @ApiBearerAuth('supabase-jwt')
  @ApiUnauthorizedResponse({
    description: 'Wrong credential channel or native session denied.',
  })
  @ApiOperation({
    summary:
      'Bind this native provider session; issue a revoke-only capability and an offline capture lease',
  })
  @ProjectedResponse(NativeBindResponseDto)
  async bind(
    @Req() req: AuthenticatedRequest,
    @Body() body: NativeBindDto,
    @Res({ passthrough: true }) response: Response,
  ) {
    response.set(BFF_PRIVATE_HEADERS);
    assertNativeChannel(req.headers ?? {}, false);
    if (!req.user.exp || req.user.exp * 1000 <= Date.now())
      throw nativeDenied();
    return this.sessions.bind(
      this.scope(req),
      new Date(req.user.exp * 1000),
      body.generation,
    );
  }

  @Post('logout')
  @HttpCode(200)
  @ApiBearerAuth('supabase-jwt')
  @ApiUnauthorizedResponse({
    description: 'Wrong credential channel or native session denied.',
  })
  @ApiOperation({
    summary:
      'Cut off this native session and revoke using this request access token',
  })
  @ProjectedResponse(NativeRevocationResponseDto)
  @ApiServiceUnavailableResponse({
    description: 'INDETERMINATE: keep tombstone and revocation capability.',
  })
  async logout(
    @Req() req: AuthenticatedRequest,
    @Body() body: NativeLogoutDto,
    @Res({ passthrough: true }) response: Response,
  ) {
    response.set(BFF_PRIVATE_HEADERS);
    const token = assertNativeChannel(req.headers ?? {}, false);
    if (!token) throw nativeDenied();
    return this.sessions.logout(this.scope(req), body.sessionId, token);
  }

  @Public()
  @Post('revoke')
  @HttpCode(200)
  @Throttle({ long: { ttl: 60000, limit: 10 } })
  @ApiOperation({
    summary: 'Consume a revoke-only capability without Cookie or Authorization',
    description:
      'A valid terminal replay only acknowledges the same cutoff. Provider revocation is pending with the disabled deferred adapter.',
  })
  @ProjectedResponse(NativeRevocationResponseDto)
  // No security scheme: the body capability is the credential, so a refused
  // capability or Cookie/Bearer channel is a typed 400, not a 401/403 challenge.
  @ApiBadRequestResponse({
    description: 'Invalid DTO or refused capability/channel.',
  })
  @ApiTooManyRequestsResponse({
    description: 'Revocation request rate exceeded.',
  })
  async revoke(
    @Req() req: AuthenticatedRequest,
    @Body() body: NativeRevocationDto,
    @Res({ passthrough: true }) response: Response,
  ) {
    response.set(BFF_PRIVATE_HEADERS);
    assertNativeChannel(req.headers ?? {}, true);
    return this.sessions.revoke(
      nativeCapabilityScope(body.capability),
      body.sessionId,
      body.capability,
    );
  }
}
