import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiConflictResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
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
import { ParentChildGuard } from '../../common/guards/parent-child.guard';
import {
  requestActorId,
  requestRoleScope,
  requestTenantId,
} from '../../common/request-identity';
import { RecordBoundariesAttendanceProjectionsService } from './attendance-projections.service';
import {
  RecordBoundariesAttendanceCourseProjectionPageDto,
  RecordBoundariesAttendanceProjectionQueryDto,
} from './dto/attendance-projection.dto';

/**
 * Course attendance percentages (FR-015). Both reads are deny-by-default
 * (OWNER-GRANT-001): no role holds them until the owner decides. Tenant and
 * school are server-derived; the learner read re-checks self/guardian link in
 * the service with tenant AND school predicates, and the roster read admits
 * only an assigned instructor.
 */
@ApiTags('Attendance projections')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({
  description: 'Forbidden (no role holds the operation)',
})
@ApiNotFoundResponse({
  description: 'RECORD_BOUNDARY.RECORD.NOT_FOUND (non-disclosing)',
})
@ApiConflictResponse({
  description: 'ATTENDANCE.PROJECTION.POLICY_CHANGED: retry the read',
})
@ApiUnprocessableEntityResponse({
  description:
    'ATTENDANCE.PROJECTION.PERIOD_INVALID or ATTENDANCE.PROJECTION.SIZE_EXCEEDED',
})
@Controller('attendance/projections')
@UseGuards(SupabaseGuard, RolesGuard)
export class RecordBoundariesAttendanceProjectionsController {
  constructor(
    private readonly projections: RecordBoundariesAttendanceProjectionsService,
  ) {}

  @Get('learners/:studentId/courses')
  @Roles(...recordBoundaryRoles(OPS.ATTENDANCE_PROJECTION_LEARNER_READ))
  @UseGuards(ParentChildGuard)
  @ApiOperation({
    summary:
      "A learner's own (or a linked guardian's learner's) course attendance percentages",
  })
  @ApiParam({ name: 'studentId', format: 'uuid' })
  @ApiOkResponse({
    type: RecordBoundariesAttendanceCourseProjectionPageDto,
    description:
      'Per-course numerator, denominator, exclusions, source version and completeness',
  })
  learnerCourses(
    @Req() req: RoleScopedRequest,
    @Param('studentId', ParseUUIDPipe) studentId: string,
    @Query() query: RecordBoundariesAttendanceProjectionQueryDto,
  ): Promise<RecordBoundariesAttendanceCourseProjectionPageDto> {
    return this.projections.learnerCourses(
      requestActorId(req),
      requestTenantId(req),
      studentId,
      query,
    );
  }

  @Get('cohorts/:cohortId/learners')
  @Roles(...recordBoundaryRoles(OPS.ATTENDANCE_PROJECTION_ROSTER_READ))
  @ApiOperation({
    summary: 'Per-learner attendance percentages of an assigned roster',
  })
  @ApiParam({
    name: 'cohortId',
    format: 'uuid',
    description: 'classes.id of the cohort',
  })
  @ApiOkResponse({
    type: RecordBoundariesAttendanceCourseProjectionPageDto,
    description:
      'Per-learner numerator, denominator, exclusions, source version and completeness',
  })
  rosterLearners(
    @Req() req: RoleScopedRequest,
    @Param('cohortId', ParseUUIDPipe) cohortId: string,
    @Query() query: RecordBoundariesAttendanceProjectionQueryDto,
  ): Promise<RecordBoundariesAttendanceCourseProjectionPageDto> {
    return this.projections.rosterLearners(
      requestActorId(req),
      requestTenantId(req),
      requestRoleScope(req),
      cohortId,
      query,
    );
  }
}
