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
import { SupabaseGuard } from '../auth/supabase.guard';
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

type IdentityRequest = { user?: { sub?: string | null } };

/**
 * Profile cell lifecycle (feature 08 FR-010). Platform scope; the named
 * drafter and approver are resolved by the service's authority port.
 */
@ApiTags('Cohort Profiles')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({
  description:
    'PROFILE.CAPABILITY.NOT_GRANTED or RELEASE.TRANSITION.NOT_PERMITTED',
})
@Controller('profile/cells')
@UseGuards(SupabaseGuard)
export class ProfileCellsController {
  constructor(private readonly cells: ProfileCellLifecycleService) {}

  @Post('drafts')
  @Throttle({ long: { limit: 20, ttl: 60_000 } })
  @ApiOperation({
    summary: 'Draft the next cell set of a profile (idempotent by intent_id)',
  })
  @ApiResponse({ status: 201, type: ProfileCellDraftView })
  @ApiResponse({ status: 409, description: 'PROFILE.INTENT.CONFLICT' })
  draft(@Req() req: IdentityRequest, @Body() dto: CohortProfilesCellDraftDto) {
    return this.cells.draft(requestGrantPrincipalId(req), dto);
  }

  @Post('drafts/:draftId/publication')
  @Throttle({ long: { limit: 5, ttl: 60_000 } })
  @ApiOperation({
    summary: 'Publish a draft as the next version; never by its drafter',
  })
  @ApiResponse({ status: 201, type: ProfileCellPublicationView })
  @ApiResponse({ status: 404, description: 'RESOURCE.NOT_FOUND' })
  @ApiResponse({
    status: 409,
    description: 'RELEASE.TRANSITION.CONFLICT or PROFILE.INTENT.CONFLICT',
  })
  publish(
    @Req() req: IdentityRequest,
    @Param() params: CohortProfilesDraftIdParamDto,
    @Body() dto: CohortProfilesCellPublishDto,
  ) {
    return this.cells.publish(
      requestGrantPrincipalId(req),
      params.draftId,
      dto,
    );
  }

  @Get('drafts')
  @ApiOperation({ summary: 'Cell drafts, newest first (max 100 per page)' })
  @ApiOkResponse({ type: ProfileCellDraftPageView })
  drafts(
    @Req() req: IdentityRequest,
    @Query() query: CohortProfilesCellListQueryDto,
  ) {
    return this.cells.listDrafts(requestGrantPrincipalId(req), query);
  }

  @Get('publications')
  @ApiOperation({
    summary: 'Published cell versions, newest first (max 100 per page)',
  })
  @ApiOkResponse({ type: ProfileCellPublicationPageView })
  publications(
    @Req() req: IdentityRequest,
    @Query() query: CohortProfilesCellListQueryDto,
  ) {
    return this.cells.listPublications(requestGrantPrincipalId(req), query);
  }
}
