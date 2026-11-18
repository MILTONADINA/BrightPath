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
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
  ApiUnprocessableEntityResponse,
} from '@nestjs/swagger';
import { RolesGuard, type RoleScopedRequest } from '../../auth/roles.guard';
import { Roles } from '../../auth/roles.decorator';
import { SupabaseGuard } from '../../auth/supabase.guard';
import {
  RECORD_BOUNDARY_OPERATIONS as OPS,
  recordBoundaryRoles,
} from '../../common/capabilities/record-boundaries.capabilities';
import {
  requestActorId,
  requestRoleScope,
  requestTenantId,
} from '../../common/request-identity';
import {
  RecordBoundariesIssueReportCardDto,
  RecordBoundariesReissueReportCardDto,
  RecordBoundariesReportCardIssueDto,
  RecordBoundariesReportCardIssuePageDto,
  RecordBoundariesReportCardIssuesQueryDto,
} from './dto/report-card-issue.dto';
import { RecordBoundariesReportCardIssueReadService } from './report-card-issue-read.service';
import { RecordBoundariesReportCardIssuesService } from './report-card-issues.service';

/**
 * Report-card issues (US-31.7; FR-030..FR-032). Grants are deny-by-default
 * (OWNER-GRANT-001) and issue/reissue are profile-denied (O-31-3), so every
 * route refuses until the owner decides. Tenant and school are server-derived.
 */
@ApiTags('Report card issues')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden or REPORT_CARD.ISSUE.NOT_APPROVED' })
@ApiNotFoundResponse({ description: 'RECORD_BOUNDARY.RECORD.NOT_FOUND (non-disclosing)' })
@Controller('report-cards/issues')
@UseGuards(SupabaseGuard, RolesGuard)
export class RecordBoundariesReportCardIssuesController {
  constructor(
    private readonly issues: RecordBoundariesReportCardIssuesService,
    private readonly reads: RecordBoundariesReportCardIssueReadService,
  ) {}

  @Post()
  @Roles(...recordBoundaryRoles(OPS.REPORT_CARD_ISSUE))
  @ApiOperation({ summary: 'Issue one content-addressed report card from exact published sources' })
  @ApiCreatedResponse({ type: RecordBoundariesReportCardIssueDto, description: 'Issued (or the same document on replay)' })
  @ApiConflictResponse({
    description:
      'REPORT_CARD.ISSUE.SOURCE_NOT_PUBLISHED, REPORT_CARD.ISSUE.SOURCE_CHANGED or IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
  })
  @ApiUnprocessableEntityResponse({
    description: 'REPORT_CARD.ISSUE.RENDER_INCOMPLETE or REPORT_CARD.ISSUE.FIELD_NOT_APPROVED',
  })
  issue(
    @Req() req: RoleScopedRequest,
    @Body() dto: RecordBoundariesIssueReportCardDto,
  ): Promise<RecordBoundariesReportCardIssueDto> {
    return this.issues.issue(
      requestActorId(req),
      requestTenantId(req),
      requestRoleScope(req),
      dto,
    );
  }

  @Post(':id/reissues')
  @Roles(...recordBoundaryRoles(OPS.REPORT_CARD_REISSUE))
  @ApiOperation({ summary: 'Reissue the current report card as a linked version; both are retained' })
  @ApiCreatedResponse({ type: RecordBoundariesReportCardIssueDto, description: 'Linked reissue' })
  @ApiConflictResponse({
    description:
      'REPORT_CARD.REISSUE.NOT_CURRENT, REPORT_CARD.REISSUE.NO_CHANGE, REPORT_CARD.ISSUE.SOURCE_CHANGED or REPORT_CARD.ISSUE.SOURCE_NOT_PUBLISHED',
  })
  @ApiUnprocessableEntityResponse({
    description: 'REPORT_CARD.ISSUE.RENDER_INCOMPLETE or REPORT_CARD.ISSUE.FIELD_NOT_APPROVED',
  })
  reissue(
    @Req() req: RoleScopedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: RecordBoundariesReissueReportCardDto,
  ): Promise<RecordBoundariesReportCardIssueDto> {
    return this.issues.reissue(
      requestActorId(req),
      requestTenantId(req),
      requestRoleScope(req),
      id,
      dto,
    );
  }

  @Get()
  @Roles(...recordBoundaryRoles(OPS.REPORT_CARD_ISSUE_READ))
  @ApiOperation({ summary: "List a learner's report-card issues with lineage (paginated, at most 100)" })
  @ApiOkResponse({ type: RecordBoundariesReportCardIssuePageDto })
  list(
    @Req() req: RoleScopedRequest,
    @Query() query: RecordBoundariesReportCardIssuesQueryDto,
  ): Promise<RecordBoundariesReportCardIssuePageDto> {
    return this.reads.list(requestTenantId(req), requestRoleScope(req), query);
  }

  @Get(':id')
  @Roles(...recordBoundaryRoles(OPS.REPORT_CARD_ISSUE_READ))
  @ApiOperation({ summary: 'Read one report-card issue after re-checking current authority' })
  @ApiOkResponse({ type: RecordBoundariesReportCardIssueDto })
  get(
    @Req() req: RoleScopedRequest,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<RecordBoundariesReportCardIssueDto> {
    return this.reads.get(requestTenantId(req), requestRoleScope(req), id);
  }
}
