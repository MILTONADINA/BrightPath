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
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { RequireMfaProof } from '../auth/mfa-proof.decorator';
import type { SchoolCapabilityRequest } from '../auth/role-grants/school-capability.guard';
import {
  StoredSchoolCapability,
  StoredSchoolCapabilityGuard,
} from '../auth/role-grants/stored-school-capability.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import { schoolGrantActor } from '../common/school-grant-actor.helper';
import { SyncRetainedReportListQueryDto } from './dto/sync-retained-report-lifecycle.dto';
import { SyncRetainedReportLifecycleService } from './sync-retained-report-lifecycle.service';

/**
 * Feature 57 FR-005: list and revoke offline-viewable reports. Creating one has
 * no route here: `POST /sync/retained-reports` stays the FR-032 refusal of
 * SyncRetainedReportController until counsel decides the retention basis.
 */
@ApiTags('Sync')
@ApiBearerAuth('supabase-jwt')
@Controller('sync/retained-reports')
@UseGuards(SupabaseGuard, StoredSchoolCapabilityGuard)
export class SyncRetainedReportLifecycleController {
  constructor(private readonly reports: SyncRetainedReportLifecycleService) {}

  @Get()
  @StoredSchoolCapability('finance.export.retrieve')
  @RequireMfaProof()
  @ApiOperation({ summary: 'List the caller retained reports (max 100)' })
  list(
    @Req() req: SchoolCapabilityRequest,
    @Query() query: SyncRetainedReportListQueryDto,
  ) {
    return this.reports.list(schoolGrantActor(req), query);
  }

  @Post(':reportId/revocation')
  @StoredSchoolCapability('finance.export.generate')
  @RequireMfaProof()
  @ApiOperation({ summary: 'Revoke a retained report' })
  revoke(
    @Req() req: SchoolCapabilityRequest,
    @Param('reportId', ParseUUIDPipe) reportId: string,
  ) {
    return this.reports.revoke(schoolGrantActor(req), reportId);
  }
}
