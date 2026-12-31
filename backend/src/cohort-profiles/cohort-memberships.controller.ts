import { CohortMembershipWriteGuard } from './cohort-membership-write.guard';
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
import { ProjectedResponse } from '../common/validation/response-projection';
import { CohortMembershipLifecycleService } from './cohort-membership-lifecycle.service';
import { CohortProfilesDraftIdParamDto } from './dto/cohort-profiles-cells.dto';
import {
  CohortProfilesMembershipDraftDto,
  CohortProfilesMembershipListQueryDto,
  CohortProfilesMembershipPublishDto,
} from './dto/cohort-profiles-membership.dto';
import {
  CohortMembershipDraftPageView,
  CohortMembershipDraftView,
  CohortMembershipVersionPageView,
  CohortMembershipVersionView,
} from './dto/cohort-profiles-membership-response.dto';
import { statingMode } from './stating-mode.helper';

type IdentityRequest = { user?: { sub?: string | null } };

import type { Request } from 'express';
import { CohortMembershipSignedChangeService } from './cohort-membership-signed-change.service';
import { CohortMembershipSignedChangeListView } from './dto/cohort-profiles-membership-response.dto';
import { CohortProfilesMembershipTenantQueryDto } from './dto/cohort-profiles-membership.dto';
/**
 * Cohort membership lifecycle (feature 08 FR-011). Platform scope only; the
 * named drafter and approver are resolved by the service's authority port.
 */
@ApiTags('Release Control')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({
  description:
    'PROFILE.CAPABILITY.NOT_GRANTED or RELEASE.TRANSITION.NOT_PERMITTED',
})
@Controller('control/cohort-memberships')
@UseGuards(SupabaseGuard)
export class CohortMembershipsController {
  constructor(
    private readonly members: CohortMembershipLifecycleService,
    private readonly signed: CohortMembershipSignedChangeService,
  ) {}

  @Get('drafts/:draftId/signed-changes')
  @ApiOperation({ summary: 'Stored signed changes that match a draft' })
  @ProjectedResponse(CohortMembershipSignedChangeListView)
  @ApiResponse({ status: 404, description: 'RESOURCE.NOT_FOUND' })
  signedChanges(
    @Req() req: IdentityRequest,
    @Param() params: CohortProfilesDraftIdParamDto,
    @Query() query: CohortProfilesMembershipTenantQueryDto,
  ) {
    return this.signed.forDraft(
      requestGrantPrincipalId(req),
      params.draftId,
      query.tenant_id,
    );
  }

  @Post('drafts')
  @UseGuards(CohortMembershipWriteGuard)
  @Throttle({ long: { limit: 5, ttl: 60_000 } })
  @ApiOperation({
    summary: 'Draft a cohort membership change (idempotent by intent_id)',
  })
  @ProjectedResponse(CohortMembershipDraftView, { created: true })
  @ApiResponse({ status: 404, description: 'RESOURCE.NOT_FOUND' })
  @ApiResponse({ status: 409, description: 'PROFILE.INTENT.CONFLICT' })
  draft(
    @Req() req: IdentityRequest,
    @Body() dto: CohortProfilesMembershipDraftDto,
  ) {
    return this.members.draft(
      requestGrantPrincipalId(req),
      dto,
      req as unknown as Request,
    );
  }

  @Post('drafts/:draftId/publication')
  @UseGuards(CohortMembershipWriteGuard)
  @Throttle({ long: { limit: 5, ttl: 60_000 } })
  @ApiOperation({
    summary: 'Publish a membership change; never by its drafter',
  })
  @ProjectedResponse(CohortMembershipVersionView, { created: true })
  @ApiResponse({ status: 404, description: 'RESOURCE.NOT_FOUND' })
  @ApiResponse({
    status: 409,
    description: 'RELEASE.TRANSITION.CONFLICT or PROFILE.INTENT.CONFLICT',
  })
  publish(
    @Req() req: IdentityRequest,
    @Param() params: CohortProfilesDraftIdParamDto,
    @Body() dto: CohortProfilesMembershipPublishDto,
  ) {
    return this.members.publish(
      requestGrantPrincipalId(req),
      params.draftId,
      dto,
      req as unknown as Request,
    );
  }

  @Get('drafts')
  @ApiOperation({ summary: 'Membership drafts, newest first (max 100)' })
  @ProjectedResponse(CohortMembershipDraftPageView)
  drafts(
    @Req() req: IdentityRequest,
    @Query() query: CohortProfilesMembershipListQueryDto,
  ) {
    return statingMode(
      this.members.listDrafts(requestGrantPrincipalId(req), query),
    );
  }

  @Get('versions')
  @ApiOperation({ summary: 'Membership versions, newest first (max 100)' })
  @ProjectedResponse(CohortMembershipVersionPageView)
  versions(
    @Req() req: IdentityRequest,
    @Query() query: CohortProfilesMembershipListQueryDto,
  ) {
    return statingMode(
      this.members.listVersions(requestGrantPrincipalId(req), query),
    );
  }
}
