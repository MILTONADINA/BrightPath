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
import {
  SchoolCapability,
  SchoolCapabilityGuard,
  type SchoolCapabilityRequest,
} from '../auth/role-grants/school-capability.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import { schoolGrantActor } from '../common/school-grant-actor.helper';
import {
  SyncRetainedReportCreateDto,
  SyncRetainedReportListQueryDto,
} from './dto/sync-retained-report-lifecycle.dto';
import { SyncRetainedReportLifecycleService } from './sync-retained-report-lifecycle.service';

/** Feature 57 FR-005: retain, list and revoke offline-viewable reports. */
@ApiTags('Sync')
@ApiBearerAuth('supabase-jwt')
@Controller('sync/retained-reports')
@UseGuards(SupabaseGuard, SchoolCapabilityGuard)
export class SyncRetainedReportLifecycleController {
  constructor(private readonly reports: SyncRetainedReportLifecycleService) {}

  @Post()
  @SchoolCapability('finance.export.generate')
  @RequireMfaProof()
  @ApiOperation({ summary: 'Retain a report for the caller until expiry' })
  create(
    @Req() req: SchoolCapabilityRequest,
    @Body() dto: SyncRetainedReportCreateDto,
  ) {
    return this.reports.create(schoolGrantActor(req), dto);
  }

  @Get()
  @SchoolCapability('finance.export.retrieve')
  @RequireMfaProof()
  @ApiOperation({ summary: 'List the caller retained reports (max 100)' })
  list(
    @Req() req: SchoolCapabilityRequest,
    @Query() query: SyncRetainedReportListQueryDto,
  ) {
    return this.reports.list(schoolGrantActor(req), query);
  }

  @Post(':reportId/revocation')
  @SchoolCapability('finance.export.generate')
  @RequireMfaProof()
  @ApiOperation({ summary: 'Revoke a retained report' })
  revoke(
    @Req() req: SchoolCapabilityRequest,
    @Param('reportId', ParseUUIDPipe) reportId: string,
  ) {
    return this.reports.revoke(schoolGrantActor(req), reportId);
  }
}
