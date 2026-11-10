import { Body, Controller, Header, HttpCode, Post, Req, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiConflictResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnprocessableEntityResponse,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { SkipSubscription } from '../common/decorators/skip-subscription.decorator';
import { AllowWithoutMfa } from '../auth/allow-without-mfa.decorator';
import type { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { RecentReauthGuard } from '../auth/recent-reauth.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import { requireActorId } from '../common/require-actor-id';
import { CeremonyOperation, CeremonyReleaseGuard } from './ceremony-release.guard';
import {
  AuthCeremoniesMfaChallengeDto,
  AuthCeremoniesMfaEnrolDto,
  AuthCeremoniesMfaEnrolmentDto,
  AuthCeremoniesMfaRemoveDto,
  AuthCeremoniesMfaReplaceDto,
  AuthCeremoniesMfaResultDto,
} from './dto/auth-ceremonies-mfa.dto';
import { MfaCeremonyService } from './mfa-ceremony.service';

const subject = (req: AuthenticatedRequest) => requireActorId(req.user.sub);

/**
 * FR-004 / US-05.4 routes. Enrol and challenge are reachable before the
 * session holds MFA (AllowWithoutMfa); replace and remove need a fresh
 * reauthentication proof (403 when stale). Admitted only with
 * BP-IDENTITY-MFA-001 in the profile and both BFF flags on.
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
  @ApiOperation({ summary: 'Start provider-owned TOTP enrolment' })
  @ApiOkResponse({ type: AuthCeremoniesMfaEnrolmentDto })
  @ApiConflictResponse({ description: 'AUTH.CEREMONY.CONFLICT concurrent setup' })
  @ApiUnprocessableEntityResponse({ description: 'AUTH.MFA.FALLBACK_DENIED' })
  enrol(@Req() req: AuthenticatedRequest, @Body() body: AuthCeremoniesMfaEnrolDto) {
    return this.mfa.enrol(subject(req), body.factor_type, body.friendly_name);
  }

  @Post('challenge')
  @HttpCode(200)
  @ApiOperation({ summary: 'Verify a TOTP code through the provider' })
  @ApiOkResponse({ type: AuthCeremoniesMfaResultDto })
  challenge(@Req() req: AuthenticatedRequest, @Body() body: AuthCeremoniesMfaChallengeDto) {
    return this.mfa.challenge(subject(req), body.factor_id, body.code);
  }

  @Post('replace')
  @HttpCode(200)
  @UseGuards(RecentReauthGuard)
  @ApiOperation({ summary: 'Replace a factor with a verified one; ends sessions' })
  @ApiOkResponse({ type: AuthCeremoniesMfaResultDto })
  @ApiForbiddenResponse({ description: 'Stale reauthentication proof' })
  replace(@Req() req: AuthenticatedRequest, @Body() body: AuthCeremoniesMfaReplaceDto) {
    return this.mfa.replace(subject(req), body.factor_id, body.replacement_factor_id);
  }

  @Post('remove')
  @HttpCode(200)
  @UseGuards(RecentReauthGuard)
  @ApiOperation({ summary: 'Remove a factor (never the last one); ends sessions' })
  @ApiOkResponse({ type: AuthCeremoniesMfaResultDto })
  @ApiConflictResponse({ description: 'AUTH.MFA.LAST_FACTOR' })
  remove(@Req() req: AuthenticatedRequest, @Body() body: AuthCeremoniesMfaRemoveDto) {
    return this.mfa.remove(subject(req), body.factor_id);
  }
}
