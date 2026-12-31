import {
  BadRequestException,
  Controller,
  Get,
  Optional,
  Param,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';
import { SYNC_WRITE_ROLES } from '../auth/app-roles';
import { RequireMfaProof } from '../auth/mfa-proof.decorator';
import type { SchoolCapabilityRequest } from '../auth/role-grants/school-capability.guard';
import {
  StoredSchoolCapability,
  StoredSchoolCapabilityGuard,
} from '../auth/role-grants/stored-school-capability.guard';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import { schoolGrantActor } from '../common/school-grant-actor.helper';
import { ProjectedResponse } from '../common/validation/response-projection';
import { SyncRetainedReportListQueryDto, SyncRetainedReportPageDto } from './dto/sync-retained-report-list.dto';
import { SyncRetainedReportParamsDto } from './dto/sync-retained-report-params.dto';
import { SyncRetainedReportViewDto } from './dto/sync-retained-report-view.dto';
import { RetainedReportDataGuard } from './retained-report-data.guard';
import { SyncRetainedReportAccessService } from './sync-retained-report-access.service';
import { SyncRetainedReportService } from './sync-retained-report.service';

@ApiTags('Sync')
@ApiBearerAuth('supabase-jwt')
@Controller('sync/retained-reports')
@UseGuards(SupabaseGuard)
export class SyncRetainedReportController {
  constructor(
    private readonly service: SyncRetainedReportService,
    // Absent only where a test mounts the FR-032 refusal alone.
    @Optional() private readonly access?: SyncRetainedReportAccessService,
  ) {}

  /** FR-032: takes no value, so none can stand in for counsel's decision. */
  @Post()
  @UseGuards(RolesGuard)
  @Roles(...SYNC_WRITE_ROLES)
  @ProjectedResponse(SyncRetainedReportViewDto, { created: true })
  @ApiOperation({ summary: 'Create a retained report (not available)' })
  @ApiNotFoundResponse({
    description: 'RELEASE.OPERATION.DISABLED (COUNSEL_POLICY_REQUIRED).',
  })
  create(): never {
    return this.service.retain();
  }

  @Get()
  @UseGuards(StoredSchoolCapabilityGuard, RetainedReportDataGuard)
  @StoredSchoolCapability('reports.retained.read')
  @RequireMfaProof()
  @ApiOperation({ summary: 'List the caller retained reports (max 100)' })
  @ApiOkResponse({ type: SyncRetainedReportPageDto })
  list(
    @Req() req: SchoolCapabilityRequest,
    @Query() query: SyncRetainedReportListQueryDto,
  ) {
    return this.access!.list(schoolGrantActor(req), query);
  }

  @Get(':reportId')
  @UseGuards(StoredSchoolCapabilityGuard, RetainedReportDataGuard)
  @StoredSchoolCapability('reports.retained.read')
  @RequireMfaProof()
  @ApiOperation({
    summary:
      'Read a retained offline report as-of identity; lock and purge at expiry or revocation (FR-005)',
  })
  @ApiParam({ name: 'reportId', format: 'uuid' })
  @ApiOkResponse({ type: SyncRetainedReportViewDto })
  read(
    @Req() req: SchoolCapabilityRequest,
    @Param() params: SyncRetainedReportParamsDto,
  ): Promise<SyncRetainedReportViewDto> {
    if (!req.user?.tenant_id)
      throw new BadRequestException('Tenant context required');
    return this.access!.read(
      params.reportId,
      schoolGrantActor(req),
      new Date(),
    );
  }
}
