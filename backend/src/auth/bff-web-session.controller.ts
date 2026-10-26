import {
  Body,
  Controller,
  Get,
  HttpCode,
  Post,
  Req,
  Res,
} from '@nestjs/common';
import {
  ApiNoContentResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiTooManyRequestsResponse,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { Request, Response } from 'express';
import { SkipSubscription } from '../common/decorators/skip-subscription.decorator';
import { AllowPasswordChange } from './allow-password-change.decorator';
import { AllowWithoutMfa } from './allow-without-mfa.decorator';
import {
  ApiBffErrors,
  ApiBffSessionErrors,
} from './bff-error-responses.decorator';
import { BffTransition } from './bff-transition.decorator';
import { BffWebSessionService } from './bff-web-session.service';
import { Public } from './public.decorator';
import {
  BffCsrfResponseDto,
  BffPasswordLoginDto,
  BffWebSessionResponseDto,
} from './dto/bff-web-session.dto';

/**
 * ADR-005 portal/PWA web session endpoints. Browser-only: same-origin cookie,
 * exact Origin, Fetch Metadata and session-bound CSRF. Native clients keep
 * Bearer intake elsewhere; an Authorization header is refused on every route.
 * @Public() only means no Bearer principal is required by the global guards;
 * @BffTransition() means ordinary cookie intake defers to the service policy.
 */
@ApiTags('Auth')
@ApiTooManyRequestsResponse({ description: 'Request rate limit exceeded' })
@Controller('auth/web-session')
@SkipSubscription()
@Public()
@BffTransition()
export class BffWebSessionController {
  constructor(private readonly sessions: BffWebSessionService) {}

  @Post('login')
  @HttpCode(200)
  @Throttle({ long: { ttl: 60000, limit: 5 } })
  @ApiBffErrors(400, 401, 403, 429, 503)
  @ApiOperation({ summary: 'Email/password sign-in issuing the opaque cookie' })
  @ApiOkResponse({ type: BffWebSessionResponseDto })
  login(
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
    @Body() body: BffPasswordLoginDto,
  ): Promise<BffWebSessionResponseDto> {
    return this.sessions.login(request, response, body);
  }

  @Get('current')
  @AllowWithoutMfa()
  @AllowPasswordChange()
  @Throttle({ long: { ttl: 60000, limit: 60 } })
  @ApiBffSessionErrors(401, 403, 429, 503)
  @ApiOperation({ summary: 'Live principal and CSRF value for the cookie' })
  @ApiOkResponse({ type: BffWebSessionResponseDto })
  current(
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ): Promise<BffWebSessionResponseDto> {
    return this.sessions.current(request, response);
  }

  @Get('csrf')
  @Throttle({ long: { ttl: 60000, limit: 30 } })
  @ApiBffSessionErrors(401, 403, 429, 503)
  @ApiOperation({ summary: 'CSRF value bound to the presented cookie' })
  @ApiOkResponse({ type: BffCsrfResponseDto })
  csrf(
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ): BffCsrfResponseDto {
    return this.sessions.csrf(request, response);
  }

  @Post('refresh')
  @HttpCode(200)
  @Throttle({ long: { ttl: 60000, limit: 20 } })
  @ApiBffSessionErrors(401, 403, 429, 503)
  @ApiOperation({ summary: 'Rotate the session and provider credentials' })
  @ApiOkResponse({ type: BffWebSessionResponseDto })
  refresh(
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ): Promise<BffWebSessionResponseDto> {
    return this.sessions.refresh(request, response);
  }

  @Post('logout')
  @HttpCode(204)
  @Throttle({ long: { ttl: 60000, limit: 20 } })
  @ApiBffSessionErrors(401, 403, 429, 503)
  @ApiOperation({ summary: 'Revoke this session and clear the cookie' })
  @ApiNoContentResponse()
  logout(
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ): Promise<void> {
    return this.sessions.logout(request, response);
  }
}
