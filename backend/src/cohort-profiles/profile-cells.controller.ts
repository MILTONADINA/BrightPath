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
  ApiOperation,
  ApiResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RequireMfaProof } from '../auth/mfa-proof.decorator';
import { PlatformOperatorGrantGuard } from '../platform/platform-operator-grant.guard';
import type { Request } from 'express';
import type { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { dutyRuleActorOf } from '../auth/duty-conflicts/duty-rules-http.helper';
import { ProjectedResponse } from '../common/validation/response-projection';
import {
  CohortProfilesCellDraftDto,
  CohortProfilesCellListQueryDto,
  CohortProfilesCellPublishDto,
  CohortProfilesDraftIdParamDto,
} from './dto/cohort-profiles-cells.dto';
import {
  ProfileCellDraftPageView,
  ProfileCellDraftView,
  ProfileCellPublicationPageView,
  ProfileCellPublicationView,
} from './dto/cohort-profiles-cells-response.dto';
import { ProfileCellLifecycleService } from './profile-cell-lifecycle.service';
import { ProfileCellWriteGuard } from './profile-cell-write.guard';
import { statingMode } from './stating-mode.helper';

/** The impersonation refusal, then the actor the authority path judges. */
function actorOf(req: AuthenticatedRequest) {
  requestGrantPrincipalId(req);
  return dutyRuleActorOf(req);
}

/**
 * Profile cell lifecycle (feature 08 FR-010). Platform scope: a live
 * platform-operator grant on every route and a second-factor proof on both
 * writes; the named drafter and approver are resolved by the service.
 */
@ApiTags('Cohort Profiles')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({
  description:
    'PROFILE.CAPABILITY.NOT_GRANTED or RELEASE.TRANSITION.NOT_PERMITTED',
})
@Controller('profile/cells')
@UseGuards(SupabaseGuard, PlatformOperatorGrantGuard)
export class ProfileCellsController {
  constructor(private readonly cells: ProfileCellLifecycleService) {}

  @Post('drafts')
  @RequireMfaProof()
  @UseGuards(ProfileCellWriteGuard)
  @Throttle({ long: { limit: 20, ttl: 60_000 } })
  @ApiOperation({
    summary: 'Draft the next cell set of a profile (idempotent by intent_id)',
  })
  @ProjectedResponse(ProfileCellDraftView, { created: true })
  @ApiResponse({ status: 409, description: 'PROFILE.INTENT.CONFLICT' })
  draft(
    @Req() req: AuthenticatedRequest,
    @Body() dto: CohortProfilesCellDraftDto,
  ) {
    return this.cells.draft(actorOf(req), dto, req as unknown as Request);
  }

  @Post('drafts/:draftId/publication')
  @RequireMfaProof()
  @UseGuards(ProfileCellWriteGuard)
  @Throttle({ long: { limit: 5, ttl: 60_000 } })
  @ApiOperation({
    summary: 'Publish a draft as the next version; never by its drafter',
  })
  @ProjectedResponse(ProfileCellPublicationView, { created: true })
  @ApiResponse({ status: 404, description: 'RESOURCE.NOT_FOUND' })
  @ApiResponse({
    status: 409,
    description: 'RELEASE.TRANSITION.CONFLICT or PROFILE.INTENT.CONFLICT',
  })
  publish(
    @Req() req: AuthenticatedRequest,
    @Param() params: CohortProfilesDraftIdParamDto,
    @Body() dto: CohortProfilesCellPublishDto,
  ) {
    return this.cells.publish(
      actorOf(req),
      params.draftId,
      dto,
      req as unknown as Request,
    );
  }

  @Get('drafts')
  @ApiOperation({ summary: 'Cell drafts, newest first (max 100 per page)' })
  @ProjectedResponse(ProfileCellDraftPageView)
  drafts(
    @Req() req: AuthenticatedRequest,
    @Query() query: CohortProfilesCellListQueryDto,
  ) {
    return statingMode(this.cells.listDrafts(actorOf(req), query));
  }

  @Get('publications')
  @ApiOperation({
    summary: 'Published cell versions, newest first (max 100 per page)',
  })
  @ProjectedResponse(ProfileCellPublicationPageView)
  publications(
    @Req() req: AuthenticatedRequest,
    @Query() query: CohortProfilesCellListQueryDto,
  ) {
    return statingMode(this.cells.listPublications(actorOf(req), query));
  }
}
