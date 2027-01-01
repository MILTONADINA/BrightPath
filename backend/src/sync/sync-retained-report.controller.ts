import {
  BadRequestException,
  Body,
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
  ApiOperation,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';
import { RequireMfaProof } from '../auth/mfa-proof.decorator';
import type { SchoolCapabilityRequest } from '../auth/role-grants/school-capability.guard';
import {
  StoredSchoolCapability,
  StoredSchoolCapabilityGuard,
} from '../auth/role-grants/stored-school-capability.guard';
import { requireRequestSnapshot } from '../auth/request-authorization-snapshot.helper';
import { SupabaseGuard } from '../auth/supabase.guard';
import { ruleSchool } from './retention-rule.helper';
import { RetentionSchoolGuard } from './retention-school.guard';
import { ReplayedThrough } from '../common/interceptors/idempotency.interceptor';
import { reportReplay } from './retention-replay.helper';
import { schoolGrantActor } from '../common/school-grant-actor.helper';
import { ProjectedResponse } from '../common/validation/response-projection';
import { SyncRetainedReportCreateDto } from './dto/sync-retained-report-create.dto';
import {
  SyncRetainedReportListQueryDto,
  SyncRetainedReportPageDto,
} from './dto/sync-retained-report-list.dto';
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

  /**
   * J203/BM-345 (FR-032): the live rule is read in the same transaction as
   * the write; without a published rule the refusal precedes any write.
   */
  @Post()
  @ReplayedThrough(reportReplay)
  @UseGuards(
    StoredSchoolCapabilityGuard,
    RetentionSchoolGuard,
    RetainedReportDataGuard,
  )
  @StoredSchoolCapability('reports.retained.read')
  @RequireMfaProof()
  @ProjectedResponse(SyncRetainedReportViewDto, { created: true })
  @ApiOperation({
    summary: 'Keep a readable report under the live retention rule (FR-032)',
  })
  @ApiNotFoundResponse({
    description:
      'RELEASE.OPERATION.DISABLED while the school has no live rule.',
  })
  create(
    @Req() req: SchoolCapabilityRequest,
    @Body() dto: SyncRetainedReportCreateDto,
  ): Promise<SyncRetainedReportViewDto> {
    const actor = schoolGrantActor(req);
    return this.access!.retain(
      dto,
      actor,
      ruleSchool(actor, requireRequestSnapshot(req).leafSchoolId),
    );
  }

  @Get()
  @UseGuards(
    StoredSchoolCapabilityGuard,
    RetentionSchoolGuard,
    RetainedReportDataGuard,
  )
  @StoredSchoolCapability('reports.retained.read')
  @RequireMfaProof()
  @ApiOperation({ summary: 'List the caller retained reports (max 100)' })
  @ProjectedResponse(SyncRetainedReportPageDto)
  list(
    @Req() req: SchoolCapabilityRequest,
    @Query() query: SyncRetainedReportListQueryDto,
  ) {
    return this.access!.list(schoolGrantActor(req), query);
  }

  @Get(':reportId')
  @ReplayedThrough(reportReplay)
  @UseGuards(
    StoredSchoolCapabilityGuard,
    RetentionSchoolGuard,
    RetainedReportDataGuard,
  )
  @StoredSchoolCapability('reports.retained.read')
  @RequireMfaProof()
  @ApiOperation({
    summary:
      'Read a retained offline report as-of identity; lock and purge at expiry or revocation (FR-005)',
  })
  @ApiParam({ name: 'reportId', format: 'uuid' })
  @ProjectedResponse(SyncRetainedReportViewDto)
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
