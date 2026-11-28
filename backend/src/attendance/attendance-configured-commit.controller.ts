import {
  Body,
  Controller,
  Param,
  ParseUUIDPipe,
  Post,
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
import type { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import {
  SchoolCapability,
  SchoolCapabilityGuard,
  type SchoolCapabilityRequest,
} from '../auth/role-grants/school-capability.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import { requestActorId, requestTenantId } from '../common/request-identity';
import { AttendanceConfiguredCommitService } from './attendance-configured-commit.service';
import { CommitConfiguredSessionDto } from './dto/attendance-configured-commit.dto';
import { ReleaseJourney } from '../common/guards/release-evidence-admission.helper';
import { JOURNEY_ATTENDANCE_001 } from '../common/guards/release-journey.registry';
import { AttendanceCommitViewDto } from './dto/attendance-commit-response.dto';

/**
 * Commits of configured sessions (BP-ATTENDANCE-COMMIT-001). The commit is the
 * one complete reviewed aggregate for a session; its intent makes retries return
 * the same commit and effect_id.
 *
 * FR-002 (BP-BLUEPRINT-0518): course-session reuse is NOT approval of a course
 * variant. Neither this commit nor the session open path accepts a course
 * session (cohort_id is a classes.id; no course discriminator exists), so no
 * course variant is admitted. Adding one requires the course-enrolment,
 * evidence-source and eligibility criteria the specification has not defined
 * yet; until then it must answer RELEASE.OPERATION.DISABLED (open question).
 */
@ApiTags('Attendance')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('attendance/configured-sessions')
@ReleaseJourney(JOURNEY_ATTENDANCE_001)
@UseGuards(SupabaseGuard, SchoolCapabilityGuard)
export class AttendanceConfiguredCommitController {
  constructor(private readonly commits: AttendanceConfiguredCommitService) {}

  @Post(':id/commits')
  @SchoolCapability('BP-ATTENDANCE-COMMIT-001')
  @ApiOperation({
    summary:
      'Commit a configured session: every roster learner marked explicitly, idempotent by intent_id',
  })
  @ApiResponse({
    status: 201,
    type: AttendanceCommitViewDto,
    description: 'Commit recorded (or replayed) with its effect_id',
  })
  @ApiResponse({
    status: 409,
    description:
      'ATTENDANCE_ROSTER_CONFLICT, ATTENDANCE_POLICY_CONFLICT, ATTENDANCE_COMMIT_INCOMPLETE, ATTENDANCE_STATUS_NOT_ENABLED, ATTENDANCE_POLICY_NOT_CONFIGURED, ATTENDANCE_SESSION_COMMITTED or ATTENDANCE_INTENT_CONFLICT',
  })
  commit(
    @Req() req: AuthenticatedRequest & SchoolCapabilityRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CommitConfiguredSessionDto,
  ) {
    return this.commits.commit(
      requestActorId(req),
      requestTenantId(req),
      req.schoolCapabilityGrants ?? [],
      id,
      dto,
    );
  }
}
