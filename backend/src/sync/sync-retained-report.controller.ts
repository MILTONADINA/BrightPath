import {
  BadRequestException,
  Controller,
  Get,
  Param,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOkResponse,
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
import { schoolGrantActor } from '../common/school-grant-actor.helper';
import { RetainedReportDataGuard } from './retained-report-data.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import { SyncRetainedReportParamsDto } from './dto/sync-retained-report-params.dto';
import { SyncRetainedReportViewDto } from './dto/sync-retained-report-view.dto';
import { SyncRetainedReportLifecycleService } from './sync-retained-report-lifecycle.service';

@ApiTags('Sync')
@ApiBearerAuth('supabase-jwt')
@Controller('sync/retained-reports')
@UseGuards(SupabaseGuard, StoredSchoolCapabilityGuard, RetainedReportDataGuard)
export class SyncRetainedReportController {
  constructor(private readonly service: SyncRetainedReportLifecycleService) {}

  @Get(':reportId')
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
    const tenantId = req.user?.tenant_id;
    if (!tenantId) throw new BadRequestException('Tenant context required');
    return this.service.read(
      params.reportId,
      schoolGrantActor(req),
      new Date(),
    );
  }
}
