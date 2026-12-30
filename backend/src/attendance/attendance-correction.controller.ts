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
  ApiForbiddenResponse,
  ApiOkResponse,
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
import { AttendanceCorrectionService } from './attendance-correction.service';
import { CorrectAttendanceMarkDto } from './dto/attendance-correction.dto';
import { ReleaseJourney } from '../common/guards/release-evidence-admission.helper';
import { JOURNEY_ATTENDANCE_001 } from '../common/guards/release-journey.registry';
import { AttendanceCorrectionViewDto } from './dto/attendance-commit-response.dto';
import { AttendanceCommitListService } from './attendance-commit-list.service';
import {
  CommittedSessionsPageDto,
  CommittedSessionsQueryDto,
} from './dto/attendance-commit-list.dto';

/** Appended, reasoned corrections of a committed attendance mark (BP-ATTENDANCE-CORRECT-001). */
@ApiTags('Attendance')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('attendance/commits')
@ReleaseJourney(JOURNEY_ATTENDANCE_001)
@UseGuards(SupabaseGuard, SchoolCapabilityGuard)
export class AttendanceCorrectionController {
  constructor(
    private readonly corrections: AttendanceCorrectionService,
    private readonly committed: AttendanceCommitListService,
  ) {}

  @Get()
  @SchoolCapability('BP-ATTENDANCE-CORRECT-001')
  @ApiOperation({
    summary:
      'List the committed sessions the caller may correct, newest first (max 100 per page)',
  })
  @ApiOkResponse({ type: CommittedSessionsPageDto })
  list(
    @Req() req: AuthenticatedRequest & SchoolCapabilityRequest,
    @Query() query: CommittedSessionsQueryDto,
  ) {
    return this.committed.list(
      requestActorId(req),
      requestTenantId(req),
      req.schoolCapabilityGrants ?? [],
      query.limit,
      query.after,
    );
  }

  @Post(':id/corrections')
  @SchoolCapability('BP-ATTENDANCE-CORRECT-001')
  @ApiOperation({
    summary:
      'Append a reasoned correction of one committed mark (idempotent by intent_id; never overwrites)',
  })
  @ApiResponse({
    status: 201,
    type: AttendanceCorrectionViewDto,
    description: 'Correction appended (or replayed)',
  })
  @ApiResponse({
    status: 409,
    description:
      'ATTENDANCE_POLICY_NOT_CONFIGURED, ATTENDANCE_CORRECTION_WINDOW_CLOSED, ATTENDANCE_CORRECTION_CONFLICT, ATTENDANCE_STATUS_NOT_ENABLED or ATTENDANCE_INTENT_CONFLICT',
  })
  correct(
    @Req() req: AuthenticatedRequest & SchoolCapabilityRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CorrectAttendanceMarkDto,
  ) {
    return this.corrections.correct(
      requestActorId(req),
      requestTenantId(req),
      req.schoolCapabilityGrants ?? [],
      id,
      dto,
    );
  }
}
