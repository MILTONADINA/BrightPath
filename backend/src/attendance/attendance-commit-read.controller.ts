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
  ApiForbiddenResponse,
  ApiOperation,
  ApiResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import {
  SchoolCapability,
  SchoolCapabilityGuard,
  type SchoolCapabilityRequest,
} from '../auth/role-grants/school-capability.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import { requestActorId, requestTenantId } from '../common/request-identity';
import { ReleaseJourney } from '../common/guards/release-evidence-admission.helper';
import { JOURNEY_ATTENDANCE_001 } from '../common/guards/release-journey.registry';
import { ProjectedResponse } from '../common/validation/response-projection';
import { attendanceReadAuthority } from './attendance-configured-session-read.helper';
import { AttendanceCommitReadService } from './attendance-commit-read.service';
import { ConfiguredRosterQueryDto } from './dto/attendance-configured-session.dto';
import { CommittedSessionViewDto } from './dto/attendance-commit-read.dto';

/**
 * The committed register of one configured session, with each learner's current
 * version_no (feature-31 FR-010). The corrector (BP-ATTENDANCE-CORRECT-001) needs the
 * commit_id and the base version; a projection reader may see the same history.
 */
@ApiTags('Attendance')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('attendance/configured-sessions')
@ReleaseJourney(JOURNEY_ATTENDANCE_001)
@UseGuards(SupabaseGuard, SchoolCapabilityGuard)
export class AttendanceCommitReadController {
  constructor(private readonly commits: AttendanceCommitReadService) {}

  @Get(':id/commit')
  @SchoolCapability('BP-ATTENDANCE-CORRECT-001', 'BP-ATTENDANCE-PROJECTION-001')
  @ApiOperation({
    summary:
      "The session's committed register: commit_id and each learner's current version_no (max 100 marks per page)",
  })
  @ProjectedResponse(CommittedSessionViewDto, {
    description: 'Commit and a cursor page of mark versions',
  })
  @ApiResponse({
    status: 404,
    description: 'ATTENDANCE_SESSION_NOT_FOUND or ATTENDANCE_COMMIT_NOT_FOUND',
  })
  committed(
    @Req() req: SchoolCapabilityRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: ConfiguredRosterQueryDto,
  ) {
    return this.commits.committed(
      requestActorId(req),
      requestTenantId(req),
      attendanceReadAuthority(req),
      id,
      query,
    );
  }
}
