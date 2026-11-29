import {
  Body,
  Controller,
  Get,
  HttpCode,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiOkResponse,
  ApiOperation,
  ApiResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { SupabaseGuard } from '../auth/supabase.guard';
import {
  requestTenantId,
  requestGrantPrincipalId,
} from '../common/request-identity';
import { CohortProfilesAccessService } from './cohort-profiles-access.service';
import { ProfileClaimsService } from './profile-claims.service';
import {
  CohortProfilesCheckClaimsDto,
  CohortProfilesClaimsViewDto,
} from './dto/cohort-profiles-claims.dto';
import { ProfileClaimsCheckView } from './dto/cohort-profiles-response.dto';

type IdentityRequest = {
  user?: { sub?: string | null; tenant_id?: string | null };
};

/**
 * Reach claims (feature 08 FR-001, FR-007, FR-009). Authenticated only: the
 * marketing site uses a reviewed build-time snapshot, never an anonymous route
 * (O-08-3). Every operation is capability-gated; grants are deny-by-default.
 */
@ApiTags('Cohort Profiles')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'PROFILE.CAPABILITY.NOT_GRANTED' })
@Controller('profile/claims')
@UseGuards(SupabaseGuard)
export class ProfileClaimsController {
  constructor(
    private readonly access: CohortProfilesAccessService,
    private readonly claims: ProfileClaimsService,
  ) {}

  @Get()
  @ApiOperation({
    summary:
      'Availability claims of the caller tenant cohort profile (EVIDENCED / UNAVAILABLE)',
  })
  @ApiOkResponse({ type: CohortProfilesClaimsViewDto })
  async read(@Req() req: IdentityRequest) {
    const tenantId = requestTenantId(req);
    await this.access.requireTenant(
      tenantId,
      requestGrantPrincipalId(req),
      'profile.claims.read',
    );
    return this.claims.claimsForTenant(tenantId);
  }

  @Post('check')
  @HttpCode(200)
  @Throttle({ long: { limit: 20, ttl: 60_000 } })
  @ApiOperation({
    summary: 'Check public text against the profile cells (no effect)',
  })
  @ApiOkResponse({
    type: ProfileClaimsCheckView,
    description: 'Every named claim is evidenced',
  })
  @ApiResponse({
    status: 422,
    description: 'PROFILE.CLAIM.UNSUPPORTED with the unsupported list',
  })
  async check(
    @Req() req: IdentityRequest,
    @Body() dto: CohortProfilesCheckClaimsDto,
  ) {
    const actorId = requestGrantPrincipalId(req);
    await this.access.requirePlatform(actorId, 'profile.claims.check');
    return this.claims.checkClaims(actorId, dto);
  }
}
