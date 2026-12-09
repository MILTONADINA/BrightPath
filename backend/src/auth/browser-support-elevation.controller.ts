import {
  Body,
  Controller,
  Get,
  Post,
  Req,
  UseGuards,
  UnauthorizedException,
} from '@nestjs/common';
import type { Request } from 'express';
import { ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { BffRoute } from './bff-route-mode.decorator';
import { BffSessionRouteDoc } from './bff-web-session.swagger';
import { bffSessionBindingOf } from './bff-session-authenticator';
import { hasValidatedBffPrincipal } from './bff-request-intake.guard';
import { SupabaseGuard } from './supabase.guard';
import { RolesGuard } from './roles.guard';
import { Roles, UserRole } from './roles.decorator';
import { StartImpersonationDto } from './dto/auth.dto';
import {
  BrowserSupportElevationResponseDto,
  BrowserSupportElevationStopDto,
} from './dto/browser-support-elevation-response.dto';
import { ApiDtoErrorsSuccessResponseDto } from './dto/auth-common-response.dto';
import { BrowserSupportElevationService } from './browser-support-elevation.service';
import { ProjectedResponse } from '../common/validation/response-projection';
import { SupportElevationIdempotentMutation } from './security-principal-threat.helper';

function binding(req: Request) {
  if (!hasValidatedBffPrincipal(req) || !req.user)
    throw new UnauthorizedException();
  const session = bffSessionBindingOf(req.user);
  if (!session) throw new UnauthorizedException();
  return { ...session, actorId: req.user.sub };
}

/** SEC-039 browser-safe variant. Deliberately NOT registered in AuthModule (O-05-2). */
@ApiTags('Auth')
@Controller('auth/web-session/support-elevation')
@BffRoute('principal')
@UseGuards(SupabaseGuard)
export class BrowserSupportElevationController {
  constructor(private readonly elevation: BrowserSupportElevationService) {}

  @Post('start')
  @Throttle({ long: { ttl: 60000, limit: 3 } })
  @BffSessionRouteDoc(
    'Start session-bound browser support access; no credential returned',
  )
  @UseGuards(RolesGuard)
  @Roles(UserRole.PLATFORM_ADMIN)
  @ProjectedResponse(BrowserSupportElevationResponseDto, { created: true })
  @SupportElevationIdempotentMutation('Time-bound support elevation started')
  start(@Req() req: Request, @Body() data: StartImpersonationDto) {
    const session = binding(req);
    return this.elevation.start(
      session.sessionId,
      session.generation,
      session.actorId,
      data,
    );
  }

  @Get('status')
  @BffSessionRouteDoc(
    'Non-credential display state of this browser session only',
  )
  @ProjectedResponse(BrowserSupportElevationResponseDto)
  status(@Req() req: Request) {
    const session = binding(req);
    return this.elevation.status(session.sessionId, session.actorId);
  }

  @Post('stop')
  @BffSessionRouteDoc(
    'End this browser session support access, including after expiry',
  )
  @ProjectedResponse(ApiDtoErrorsSuccessResponseDto, { created: true })
  @SupportElevationIdempotentMutation('Support elevation ended')
  stop(@Req() req: Request, @Body() data: BrowserSupportElevationStopDto) {
    const session = binding(req);
    return this.elevation.stop(
      session.sessionId,
      session.generation,
      session.actorId,
      data.elevationId,
    );
  }
}
