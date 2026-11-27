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
import * as ReportCardIssuesSwagger from './report-card-issues.controller.swagger';

/**
 * Report-card issues (US-31.7; FR-030..FR-032). Grants are deny-by-default
 * (OWNER-GRANT-001) and issue/reissue are profile-denied (O-31-3), so every
 * route refuses until the owner decides. Tenant and school are server-derived.
 */
@ApiTags('Report card issues')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse(ReportCardIssuesSwagger.CLASS_FORBIDDEN)
@ApiNotFoundResponse(ReportCardIssuesSwagger.CLASS_NOT_FOUND)
@Controller('report-cards/issues')
@UseGuards(SupabaseGuard, RolesGuard)
export class RecordBoundariesReportCardIssuesController {
  constructor(
    private readonly issues: RecordBoundariesReportCardIssuesService,
    private readonly reads: RecordBoundariesReportCardIssueReadService,
  ) {}

  @Post()
  @Roles(...recordBoundaryRoles(OPS.REPORT_CARD_ISSUE))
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
  @Roles(...recordBoundaryRoles(OPS.REPORT_CARD_REISSUE))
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
  @Roles(...recordBoundaryRoles(OPS.REPORT_CARD_ISSUE_READ))
  @ApiOperation(ReportCardIssuesSwagger.LIST_OPERATION)
  @ApiOkResponse({ type: RecordBoundariesReportCardIssuePageDto })
  list(
    @Req() req: RoleScopedRequest,
    @Query() query: RecordBoundariesReportCardIssuesQueryDto,
  ): Promise<RecordBoundariesReportCardIssuePageDto> {
    return this.reads.list(requestTenantId(req), requestRoleScope(req), query);
  }

  @Get(':id')
  @Roles(...recordBoundaryRoles(OPS.REPORT_CARD_ISSUE_READ))
  @ApiOperation(ReportCardIssuesSwagger.GET_OPERATION)
  @ApiOkResponse({ type: RecordBoundariesReportCardIssueDto })
  get(
    @Req() req: RoleScopedRequest,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<RecordBoundariesReportCardIssueDto> {
    return this.reads.get(requestTenantId(req), requestRoleScope(req), id);
  }
}
