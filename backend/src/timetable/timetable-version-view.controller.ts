import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Query,
  Req,
} from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiResponse } from '@nestjs/swagger';
import type { RoleScopedRequest } from '../auth/roles.guard';
import {
  requestActorId,
  requestRoleScope,
  requestTenantId,
} from '../common/request-identity';
import { TIMETABLE_CAPABILITY } from '../common/capabilities/timetable.capabilities';
import {
  TimetableVersionCurrentQueryDto,
  TimetableVersionCurrentViewDto,
  TimetableVersionUtilizationQueryDto,
} from './dto/timetable-version.dto';
import { RequireTimetableCapability } from './timetable-capability.guard';
import { TimetableVersionApi } from './timetable-version-api.decorator';
import { TimetableVersionProjectionService } from './timetable-version-projection.service';
import { TimetableVersionUtilizationService } from './timetable-version-utilization.service';
import { TimetableVersionViewService } from './timetable-version-view.service';
import {
  TimetableStudentProjectionDto,
  TimetableUtilizationReportDto,
} from './dto/timetable-version-read-response.dto';

/** View operation (BP-TIMETABLE-VIEW-001) and utilization report (BP-BLUEPRINT-0516-001). */
@TimetableVersionApi()
@Controller('timetables')
export class TimetableVersionViewController {
  constructor(
    private readonly view: TimetableVersionViewService,
    private readonly projection: TimetableVersionProjectionService,
    private readonly utilization: TimetableVersionUtilizationService,
  ) {}

  @Get('current')
  @RequireTimetableCapability(TIMETABLE_CAPABILITY.VIEW)
  @ApiOperation({
    summary:
      'The one currently published version with its freshness; never a draft',
  })
  @ApiOkResponse({
    type: TimetableVersionCurrentViewDto,
    description:
      'Version id, school timezone, observation time, freshness, slots with nullable subject_name/room_name',
  })
  @ApiResponse({
    status: 404,
    description:
      'TIMETABLE.NO_PUBLISHED_VERSION (also for revoked or foreign requests)',
  })
  current(
    @Req() req: RoleScopedRequest,
    @Query() query: TimetableVersionCurrentQueryDto,
  ) {
    return this.view.current(
      requestActorId(req),
      requestTenantId(req),
      requestRoleScope(req),
      query,
    );
  }

  @Get('student/:studentId/projection')
  @RequireTimetableCapability(TIMETABLE_CAPABILITY.VIEW)
  @ApiOperation({
    summary:
      'A learner projection from registrations or cohort per the allocation policy',
  })
  @ApiOkResponse({
    type: TimetableStudentProjectionDto,
    description: 'Slots, retained flag and reviewable version conflicts',
  })
  projectStudent(
    @Req() req: RoleScopedRequest,
    @Param('studentId', ParseUUIDPipe) studentId: string,
    @Query('period_id', ParseUUIDPipe) periodId: string,
  ) {
    return this.projection.project(
      requestActorId(req),
      requestTenantId(req),
      requestRoleScope(req),
      studentId,
      periodId,
    );
  }

  @Get('utilization')
  @RequireTimetableCapability(TIMETABLE_CAPABILITY.UTILIZATION)
  @ApiOperation({
    summary:
      'Utilization with scope, interval, source versions and a completeness flag',
  })
  @ApiOkResponse({
    type: TimetableUtilizationReportDto,
    description: 'Report; complete only when no source is omitted or stale',
  })
  utilizationReport(
    @Req() req: RoleScopedRequest,
    @Query() query: TimetableVersionUtilizationQueryDto,
  ) {
    return this.utilization.report(
      requestActorId(req),
      requestTenantId(req),
      requestRoleScope(req),
      query,
    );
  }
}
