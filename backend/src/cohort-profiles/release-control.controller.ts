import { requestGrantPrincipalId } from '../common/request-identity';
import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Query,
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
import { PlatformOperatorGrantGuard } from '../platform/platform-operator-grant.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import { ManifestTransitionAuthority } from '../auth/role-grants/manifest-transition-authority';
import { CohortProfilesAccessService } from './cohort-profiles-access.service';
import { ReleaseControlReadService } from './release-control-read.service';
import { ReleaseManifestAdmissionService } from './release-manifest-admission.service';
import { ReleaseManifestTransitionService } from './release-manifest-transition.service';
import type { LiveAgain } from './release-recheck.helper';
import {
  ApiManifestAdmittedCreated,
  ApiManifestTransitionCreated,
  RELEASE_CONTROL_REFUSALS,
} from './release-control-docs.helper';
import { releaseManifestDraft } from './operator-draft.helper';
import {
  CohortProfilesAdmitManifestDto,
  CohortProfilesControlPageQueryDto,
  CohortProfilesManifestIdParamDto,
  CohortProfilesTransitionDto,
} from './dto/cohort-profiles-release.dto';
import {
  CohortMemberPageView,
  ReleaseManifestPageView,
} from './dto/cohort-profiles-response.dto';
type IdentityRequest = { user?: { sub?: string | null } };

/**
 * Release control plane (feature 08 FR-005, FR-009). Platform scope only, never
 * reachable by tenant authority; signatures on the pinned registry authorize
 * effects. Verification failures do not refund the throttle counter.
 */
@ApiTags('Release Control')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: RELEASE_CONTROL_REFUSALS })
@Controller('control')
@UseGuards(SupabaseGuard, PlatformOperatorGrantGuard)
export class CohortProfileReleaseControlController {
  constructor(
    private readonly access: CohortProfilesAccessService,
    private readonly admission: ReleaseManifestAdmissionService,
    private readonly transitions: ReleaseManifestTransitionService,
    private readonly reads: ReleaseControlReadService,
    private readonly drafters: ManifestTransitionAuthority,
  ) {}

  @Post('manifests')
  @Throttle({ long: { limit: 5, ttl: 60_000 } })
  @ApiOperation({
    summary:
      'Verify and admit a signed release manifest (idempotent by intent_id)',
  })
  @ApiManifestAdmittedCreated()
  async admit(
    @Req() req: IdentityRequest,
    @Body() dto: CohortProfilesAdmitManifestDto,
  ) {
    const actorId = requestGrantPrincipalId(req);
    const draft = releaseManifestDraft(dto.manifest);
    const act = 'release.manifest.admit';
    const live: LiveAgain = (tx) =>
      this.access.requireApproval(actorId, act, draft, req, tx);
    await live();
    return this.admission.admit(actorId, dto, undefined, live);
  }

  @Post('manifests/:id/transitions')
  @Throttle({ long: { limit: 5, ttl: 60_000 } })
  @ApiOperation({
    summary: 'Transition a manifest under its role quorum (compare-and-set)',
  })
  @ApiManifestTransitionCreated()
  @ApiResponse({ status: 404, description: 'RELEASE.MANIFEST.NOT_FOUND' })
  @ApiResponse({
    status: 409,
    description: 'RELEASE.TRANSITION.CONFLICT or PROFILE.INTENT.CONFLICT',
  })
  async transition(
    @Req() req: IdentityRequest,
    @Param() params: CohortProfilesManifestIdParamDto,
    @Body() dto: CohortProfilesTransitionDto,
  ) {
    const actorId = requestGrantPrincipalId(req);
    const act = 'release.manifest.transition';
    const live: LiveAgain = async (tx) => {
      await this.drafters.assertTransition(actorId, params.id, tx);
      await this.access.requireStepUp(actorId, act, req, tx);
    };
    await live();
    return this.transitions.transition(
      actorId,
      params.id,
      dto,
      undefined,
      live,
    );
  }

  @Get('manifests')
  @ApiOperation({
    summary: 'Manifests of this environment, newest first (max 100 per page)',
  })
  @ApiOkResponse({
    type: ReleaseManifestPageView,
    description:
      'Keyset page of manifests with transition receipts and recent verification-failure reason codes (no bytes or signatures)',
  })
  async manifests(
    @Req() req: IdentityRequest,
    @Query() query: CohortProfilesControlPageQueryDto,
  ) {
    await this.access.requirePlatform(
      requestGrantPrincipalId(req),
      'release.manifest.read',
    );
    return this.reads.manifests(query);
  }

  @Get('cohorts')
  @ApiOperation({
    summary: 'Cohort membership, newest first (max 100 per page)',
  })
  @ApiOkResponse({
    type: CohortMemberPageView,
    description: 'Keyset page of cohort members',
  })
  async cohorts(
    @Req() req: IdentityRequest,
    @Query() query: CohortProfilesControlPageQueryDto,
  ) {
    await this.access.requirePlatform(
      requestGrantPrincipalId(req),
      'release.cohort.read',
    );
    return this.reads.cohorts(query);
  }
}
