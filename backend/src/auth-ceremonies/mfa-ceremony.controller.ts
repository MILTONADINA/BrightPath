import {
  Body,
  Controller,
  ForbiddenException,
  Get,
  Header,
  HttpCode,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiConflictResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiProperty,
  ApiTags,
  ApiUnauthorizedResponse,
  ApiUnprocessableEntityResponse,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { SkipSubscription } from '../common/decorators/skip-subscription.decorator';
import { AllowWithoutMfa } from '../auth/allow-without-mfa.decorator';
import type { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { RecentReauthGuard } from '../auth/recent-reauth.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import { requireActorId } from '../common/require-actor-id';
import {
  CeremonyOperation,
  CeremonyReleaseGuard,
} from './ceremony-release.guard';
import * as Dto from './dto/auth-ceremonies-mfa.dto';
import * as S from './mfa-ceremony.controller.swagger';
import { MfaCeremonyService } from './mfa-ceremony.service';
import { elevationSessionOf } from './mfa-elevation.helper';
import { hasValidatedBffPrincipal } from '../auth/bff-request-intake.guard';

/** One provider factor as the sign-in step sees it: no secret, no URI, no type. */
export class AuthCeremoniesMfaFactorDto {
  @ApiProperty()
  factor_id!: string;

  @ApiProperty({ type: String, nullable: true, maxLength: 64 })
  friendly_name!: string | null;

  @ApiProperty()
  verified!: boolean;
}

export class AuthCeremoniesMfaFactorListDto {
  @ApiProperty({ type: [AuthCeremoniesMfaFactorDto], maxItems: 10 })
  factors!: AuthCeremoniesMfaFactorDto[];
}

const subject = (req: AuthenticatedRequest) => requireActorId(req.user.sub);

/**
 * FR-004 / US-05.4 routes. Enrol and challenge are reachable before the
 * session holds MFA (AllowWithoutMfa); replace and remove need a fresh
 * reauthentication proof (403 when stale). Admitted only with
 * BP-IDENTITY-MFA-001 in the profile and both BFF flags on. A verified
 * challenge elevates the caller's CURRENT provider session (aal2).
 */
@ApiTags('Auth ceremonies')
@ApiBearerAuth('supabase-jwt')
@ApiNotFoundResponse({ description: 'RELEASE.OPERATION.DISABLED' })
@Controller('auth/mfa')
@CeremonyOperation('BP-IDENTITY-MFA-001')
@UseGuards(CeremonyReleaseGuard, SupabaseGuard)
@AllowWithoutMfa()
@SkipSubscription()
@Throttle({ long: { limit: 10, ttl: 60_000 } })
export class MfaCeremonyController {
  constructor(private readonly mfa: MfaCeremonyService) {}

  @Post('enroll')
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  @ApiOperation(S.ENROL_OPERATION)
  @ApiOkResponse({ type: Dto.AuthCeremoniesMfaEnrolmentDto })
  @ApiConflictResponse(S.ENROL_CONFLICT)
  @ApiUnprocessableEntityResponse(S.ENROL_FALLBACK_DENIED)
  enrol(
    @Req() req: AuthenticatedRequest,
    @Body() body: Dto.AuthCeremoniesMfaEnrolDto,
  ) {
    return this.mfa.enrol(subject(req), body.factor_type, body.friendly_name);
  }

  @Get('factors')
  @Header('Cache-Control', 'no-store')
  @ApiOperation(S.FACTORS_OPERATION)
  @ApiOkResponse({ type: AuthCeremoniesMfaFactorListDto })
  factors(@Req() req: AuthenticatedRequest) {
    return this.mfa.listFactors(subject(req));
  }

  @Post('challenge')
  @HttpCode(200)
  @ApiOperation(S.CHALLENGE_OPERATION)
  @ApiOkResponse({ type: Dto.AuthCeremoniesMfaResultDto })
  @ApiUnauthorizedResponse(S.CHALLENGE_SESSION_EXPIRED)
  @ApiForbiddenResponse({
    description:
      'Cookie-session callers must use the web-session MFA ceremony.',
  })
  challenge(
    @Req() req: AuthenticatedRequest,
    @Body() body: Dto.AuthCeremoniesMfaChallengeDto,
  ) {
    if (hasValidatedBffPrincipal(req))
      throw new ForbiddenException('Use the web-session MFA ceremony');
    const subjectId = subject(req);
    const sessionId = elevationSessionOf(req, subjectId);
    return this.mfa.challenge(subjectId, body.factor_id, body.code, sessionId);
  }

  @Post('replace')
  @HttpCode(200)
  @UseGuards(RecentReauthGuard)
  @ApiOperation(S.REPLACE_OPERATION)
  @ApiOkResponse({ type: Dto.AuthCeremoniesMfaResultDto })
  @ApiForbiddenResponse(S.STALE_REAUTH)
  replace(
    @Req() req: AuthenticatedRequest,
    @Body() body: Dto.AuthCeremoniesMfaReplaceDto,
  ) {
    return this.mfa.replace(
      subject(req),
      body.factor_id,
      body.replacement_factor_id,
    );
  }

  @Post('remove')
  @HttpCode(200)
  @UseGuards(RecentReauthGuard)
  @ApiOperation(S.REMOVE_OPERATION)
  @ApiOkResponse({ type: Dto.AuthCeremoniesMfaResultDto })
  @ApiConflictResponse(S.REMOVE_LAST_FACTOR)
  remove(
    @Req() req: AuthenticatedRequest,
    @Body() body: Dto.AuthCeremoniesMfaRemoveDto,
  ) {
    return this.mfa.remove(subject(req), body.factor_id);
  }
}
