import {
  Body,
  Controller,
  Get,
  HttpCode,
  Inject,
  NotFoundException,
  Param,
  Post,
  Query,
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
import { SkipSubscription } from '../common/decorators/skip-subscription.decorator';
import { BFF_PRIVATE_HEADERS } from './bff-http-policy.helper';
import { BffRoute } from './bff-route-mode.decorator';
import { BFF_SESSION_SECURITY } from './bff-web-session.swagger';
import { SupabaseGuard } from './supabase.guard';
import {
  WebNativeCredentialsListQueryDto,
  WebNativeCredentialsRefParamDto,
  WebNativeCredentialsRevokeDto,
  WebNativeCredentialsRevokeOutcomeDto,
  WebNativeCredentialsSessionPageDto,
} from './dto/web-native-credentials.dto';
import {
  WEB_NATIVE_CREDENTIALS_RUNTIME,
  requireIdempotencyKey,
  resolveWebNativeCaller,
  sessionOperationDisabled,
  type WebNativeCredentialsRuntime,
} from './web-native-credentials.helper';
import * as S from './web-native-credentials.controller.swagger';

const THROTTLE = { long: { ttl: 60000, limit: 10 } } as const;

/**
 * Feature 42 FR-011 / FR-015 / FR-018: privacy-safe session list and
 * revocation for the caller's own portal and device sessions. Registered with
 * the BFF routes (BFF_WEB_SESSION_ENABLED=true); every route is principal
 * mode, so the BFF intake has already checked cookie, exact Origin, Fetch
 * Metadata and CSRF and re-resolved the live principal before this runs.
 *
 * Not SkipIdempotency: req.user is bound before interceptors on principal
 * routes, so the shared IdempotencyInterceptor namespaces each key by the
 * caller and replays the first outcome (409 on a different body). List and
 * revoke-one answer RELEASE.OPERATION.DISABLED (404) unless
 * BFF_SESSION_LIST_ENABLED=true (BP-SESSION-LIST-001 is not in V1).
 */
@ApiTags('Auth')
@SkipSubscription()
@UseGuards(SupabaseGuard)
@ApiCookieAuth(BFF_SESSION_SECURITY)
@S.CLASS_ERRORS
@Controller('auth/web-session/sessions')
export class WebNativeCredentialsController {
  constructor(
    @Inject(WEB_NATIVE_CREDENTIALS_RUNTIME)
    private readonly runtime: WebNativeCredentialsRuntime | null,
  ) {}

  private live(): WebNativeCredentialsRuntime {
    if (!this.runtime) throw new NotFoundException();
    return this.runtime;
  }

  @Get()
  @BffRoute('principal')
  @Throttle(THROTTLE)
  @ApiOperation(S.LIST_OPERATION)
  @ApiOkResponse({ type: WebNativeCredentialsSessionPageDto })
  @S.LIST_ERRORS
  async list(
    @Query() query: WebNativeCredentialsListQueryDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<WebNativeCredentialsSessionPageDto> {
    const runtime = this.live();
    if (!runtime.listEnabled) throw sessionOperationDisabled();
    const caller = await resolveWebNativeCaller(runtime.context, req);
    const page = await runtime.sessions.list(caller, caller.role, {
      cursor: query.cursor,
      limit: query.limit,
      targetUserId: query.target_user_id,
      reason: query.reason,
    });
    res.set(BFF_PRIVATE_HEADERS);
    return page as unknown as WebNativeCredentialsSessionPageDto;
  }

  @Post('revoke-all')
  @BffRoute('principal')
  @HttpCode(200)
  @Throttle(THROTTLE)
  @S.IDEMPOTENCY_HEADER
  @ApiOperation(S.REVOKE_ALL_OPERATION)
  @ApiOkResponse({ type: WebNativeCredentialsRevokeOutcomeDto })
  @S.REVOKE_ALL_ERRORS
  async revokeAll(
    @Body() _dto: WebNativeCredentialsRevokeDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<WebNativeCredentialsRevokeOutcomeDto> {
    const runtime = this.live();
    requireIdempotencyKey(req);
    const caller = await resolveWebNativeCaller(runtime.context, req);
    const outcome = await runtime.sessions.revokeAll(caller);
    res.set(BFF_PRIVATE_HEADERS);
    res.setHeader('Set-Cookie', runtime.policy.clearCookie());
    return outcome as unknown as WebNativeCredentialsRevokeOutcomeDto;
  }

  @Post(':ref/revoke')
  @BffRoute('principal')
  @HttpCode(200)
  @Throttle(THROTTLE)
  @S.IDEMPOTENCY_HEADER
  @ApiOperation(S.REVOKE_ONE_OPERATION)
  @ApiOkResponse({ type: WebNativeCredentialsRevokeOutcomeDto })
  @S.REVOKE_ONE_ERRORS
  async revokeOne(
    @Param() params: WebNativeCredentialsRefParamDto,
    @Body() _dto: WebNativeCredentialsRevokeDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<WebNativeCredentialsRevokeOutcomeDto> {
    const runtime = this.live();
    if (!runtime.listEnabled) throw sessionOperationDisabled();
    requireIdempotencyKey(req);
    const caller = await resolveWebNativeCaller(runtime.context, req);
    const outcome = await runtime.sessions.revokeOne(caller, params.ref);
    res.set(BFF_PRIVATE_HEADERS);
    if (outcome.current_included)
      res.setHeader('Set-Cookie', runtime.policy.clearCookie());
    return outcome as unknown as WebNativeCredentialsRevokeOutcomeDto;
  }
}
