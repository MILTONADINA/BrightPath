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
import type { RoleScopedRequest } from '../../auth/roles.guard';
import {
  StoredSchoolCapability,
  StoredSchoolCapabilityGuard,
} from '../../auth/role-grants/stored-school-capability.guard';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { RECORD_BOUNDARY_OPERATIONS as OPS } from '../../common/capabilities/record-boundaries.capabilities';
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
import * as ReportCardIssuesSwagger from './report-card-issues.controller.swagger';

/**
 * Report-card issues (US-31.7; FR-030..FR-032). A named school grant admits,
 * read from the stored grants (never a role label), with the session's second
 * factor for issue and reissue. A release-restricted runtime refuses every
 * route: its catalogue row is on no release list. Tenant and school are
 * server-derived from the grant and the stored record.
 */
@ApiTags('Report card issues')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse(ReportCardIssuesSwagger.CLASS_FORBIDDEN)
@ApiNotFoundResponse(ReportCardIssuesSwagger.CLASS_NOT_FOUND)
@Controller('report-cards/issues')
@UseGuards(SupabaseGuard, StoredSchoolCapabilityGuard)
export class RecordBoundariesReportCardIssuesController {
  constructor(
    private readonly issues: RecordBoundariesReportCardIssuesService,
    private readonly reads: RecordBoundariesReportCardIssueReadService,
  ) {}

  @Post()
  @StoredSchoolCapability(OPS.REPORT_CARD_ISSUE)
  @ApiOperation(ReportCardIssuesSwagger.ISSUE_OPERATION)
  @ApiCreatedResponse(ReportCardIssuesSwagger.ISSUE_CREATED)
  @ApiConflictResponse(ReportCardIssuesSwagger.ISSUE_CONFLICT)
  @ApiUnprocessableEntityResponse(ReportCardIssuesSwagger.ISSUE_UNPROCESSABLE)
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
  @StoredSchoolCapability(OPS.REPORT_CARD_REISSUE)
  @ApiOperation(ReportCardIssuesSwagger.REISSUE_OPERATION)
  @ApiCreatedResponse(ReportCardIssuesSwagger.REISSUE_CREATED)
  @ApiConflictResponse(ReportCardIssuesSwagger.REISSUE_CONFLICT)
  @ApiUnprocessableEntityResponse(ReportCardIssuesSwagger.REISSUE_UNPROCESSABLE)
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
  @StoredSchoolCapability(OPS.REPORT_CARD_ISSUE_READ)
  @ApiOperation(ReportCardIssuesSwagger.LIST_OPERATION)
  @ApiOkResponse({ type: RecordBoundariesReportCardIssuePageDto })
  list(
    @Req() req: RoleScopedRequest,
    @Query() query: RecordBoundariesReportCardIssuesQueryDto,
  ): Promise<RecordBoundariesReportCardIssuePageDto> {
    return this.reads.list(requestTenantId(req), requestRoleScope(req), query);
  }

  @Get(':id')
  @StoredSchoolCapability(OPS.REPORT_CARD_ISSUE_READ)
  @ApiOperation(ReportCardIssuesSwagger.GET_OPERATION)
  @ApiOkResponse({ type: RecordBoundariesReportCardIssueDto })
  get(
    @Req() req: RoleScopedRequest,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<RecordBoundariesReportCardIssueDto> {
    return this.reads.get(requestTenantId(req), requestRoleScope(req), id);
  }
}
