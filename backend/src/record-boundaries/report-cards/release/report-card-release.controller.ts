import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiConflictResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { SupabaseGuard } from '../../../auth/supabase.guard';
import { ProjectedResponse } from '../../../common/validation/response-projection';
import {
  ReportCardReleaseDraftDto,
  ReportCardReleaseDto,
  ReportCardReleaseOutcomePageDto,
  ReportCardReleaseOutcomesQueryDto,
  ReportCardReleaseRecipientsDto,
  ReportCardReleaseRecipientsQueryDto,
  ReportCardReleaseRunPageDto,
  ReportCardReleaseRunsQueryDto,
  ReportCardReleaseView,
} from './report-card-release.dto';
import {
  ReportCardReleaseGuard,
  type ReleaseAccess,
  type ReleaseRequest,
} from './report-card-release.guard';
import { ReportCardReleaseReadService } from './report-card-release.read.service';
import { ReportCardReleaseService } from './report-card-release.service';

/** The guard set it: no route here runs without it. */
const access = (req: ReleaseRequest) => req.releaseAccess as ReleaseAccess;

/** Feature 31 US-31.8: the two-person release of an issued run. */
@ApiTags('Report card release')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'OPERATION.NOT_PERMITTED or step-up' })
@ApiNotFoundResponse({ description: 'REPORT_CARD_RUN_NOT_FOUND' })
@Controller('report-cards/releases')
@UseGuards(SupabaseGuard, ReportCardReleaseGuard)
export class ReportCardReleaseController {
  constructor(
    private readonly releases: ReportCardReleaseService,
    private readonly reads: ReportCardReleaseReadService,
  ) {}

  @Get('runs')
  @ApiOperation({ summary: 'Issued runs of the schools held, one page' })
  @ProjectedResponse(ReportCardReleaseRunPageDto)
  runs(
    @Query() query: ReportCardReleaseRunsQueryDto,
    @Req() req: ReleaseRequest,
  ) {
    return this.reads.runs(access(req), query.after, query.limit);
  }

  @Get('recipients')
  @ApiOperation({ summary: 'Who of a run receives it, and why not the rest' })
  @ProjectedResponse(ReportCardReleaseRecipientsDto)
  recipients(
    @Query() query: ReportCardReleaseRecipientsQueryDto,
    @Req() req: ReleaseRequest,
  ) {
    const held = access(req);
    return this.reads.recipients(
      held,
      {
        tenantId: held.tenantId,
        organizationId: query.organization_id,
        termId: query.term_id,
        classSectionId: query.class_section_id,
      },
      query.after,
      query.limit,
    );
  }

  @Get(':id/outcomes')
  @ApiOperation({ summary: 'The outcome per learner of a released run' })
  @ProjectedResponse(ReportCardReleaseOutcomePageDto)
  outcomes(
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: ReportCardReleaseOutcomesQueryDto,
    @Req() req: ReleaseRequest,
  ) {
    return this.reads.outcomes(
      access(req),
      id,
      query.organization_id,
      query.after,
      query.limit,
    );
  }

  @Post('drafts')
  @Throttle({ long: { limit: 20, ttl: 60_000 } })
  @ApiOperation({ summary: 'Draft the release of a run' })
  @ApiConflictResponse({ description: 'REPORT_CARD_RELEASE_STALE_OR_REUSED' })
  @ProjectedResponse(ReportCardReleaseView, { created: true })
  draft(@Body() dto: ReportCardReleaseDraftDto, @Req() req: ReleaseRequest) {
    return this.releases.draft(access(req), dto);
  }

  @Post('drafts/:id/release')
  @Throttle({ long: { limit: 20, ttl: 60_000 } })
  @ApiOperation({ summary: 'Release a draft made by another person' })
  @ApiConflictResponse({ description: 'REPORT_CARD_RELEASE_STALE_OR_REUSED' })
  @ProjectedResponse(ReportCardReleaseView, { created: true })
  release(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ReportCardReleaseDto,
    @Req() req: ReleaseRequest,
  ) {
    return this.releases.release(access(req), id, dto);
  }
}
