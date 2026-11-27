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
import {
  SchoolCapability,
  SchoolCapabilityGuard,
  type SchoolCapabilityRequest,
} from '../auth/role-grants/school-capability.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import { requestActorId, requestTenantId } from '../common/request-identity';
import { attendanceReadAuthority } from './attendance-configured-session-read.helper';
import { AttendanceConfiguredSessionService } from './attendance-configured-session.service';
import {
  ConfiguredRosterPageDto,
  ConfiguredRosterQueryDto,
  ConfiguredSessionPageDto,
  ConfiguredSessionViewDto,
  ConfiguredSessionsQueryDto,
  OpenConfiguredSessionDto,
} from './dto/attendance-configured-session.dto';
import { ReleaseJourney } from '../common/guards/release-evidence-admission.helper';
import { JOURNEY_ATTENDANCE_001 } from '../common/guards/release-journey.registry';

/**
 * Configured attendance sessions (BP-ATTENDANCE-SESSION-001). Tenant and school
 * come from the server (the request's tenant and the school of the cohort or the
 * caller's own school context), never from a body field the caller controls.
 */
@ApiTags('Attendance')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('attendance/configured-sessions')
@ReleaseJourney(JOURNEY_ATTENDANCE_001)
@UseGuards(SupabaseGuard, SchoolCapabilityGuard)
export class AttendanceConfiguredSessionController {
  constructor(private readonly sessions: AttendanceConfiguredSessionService) {}

  @Post()
  @SchoolCapability('BP-ATTENDANCE-SESSION-001')
  @ApiOperation({
    summary:
      'Open a configured session for a cohort and day (idempotent by intent_id)',
  })
  @ApiResponse({
    status: 201,
    description: 'Session aggregate opened or replayed',
    type: ConfiguredSessionViewDto,
  })
  @ApiResponse({
    status: 409,
    description:
      'ATTENDANCE_POLICY_NOT_CONFIGURED, ATTENDANCE_SESSION_NOT_CONFIGURED or ATTENDANCE_INTENT_CONFLICT',
  })
  open(
    @Req() req: SchoolCapabilityRequest,
    @Body() dto: OpenConfiguredSessionDto,
  ) {
    return this.sessions.open(
      requestActorId(req),
      requestTenantId(req),
      req.schoolCapabilityGrants ?? [],
      dto,
    );
  }

  @Get()
  @SchoolCapability('BP-ATTENDANCE-PROJECTION-001')
  @ApiOperation({
    summary: 'List configured sessions of one cohort (max 100 per page)',
  })
  @ApiOkResponse({
    description: 'Cursor page of sessions',
    type: ConfiguredSessionPageDto,
  })
  @ApiResponse({ status: 404, description: 'Attendance class not found' })
  list(
    @Req() req: SchoolCapabilityRequest,
    @Query() query: ConfiguredSessionsQueryDto,
  ) {
    return this.sessions.list(
      requestActorId(req),
      requestTenantId(req),
      attendanceReadAuthority(req),
      query,
    );
  }

  @Get(':id')
  @SchoolCapability('BP-ATTENDANCE-PROJECTION-001')
  @ApiOperation({ summary: 'Get one configured session aggregate' })
  @ApiOkResponse({
    description: 'Configured session',
    type: ConfiguredSessionViewDto,
  })
  @ApiResponse({ status: 404, description: 'ATTENDANCE_SESSION_NOT_FOUND' })
  get(
    @Req() req: SchoolCapabilityRequest,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.sessions.get(
      requestActorId(req),
      requestTenantId(req),
      attendanceReadAuthority(req),
      id,
    );
  }

  @Get(':id/roster')
  @SchoolCapability('BP-ATTENDANCE-PROJECTION-001')
  @ApiOperation({
    summary:
      'List the session roster with each learner mark (max 100 per page)',
  })
  @ApiOkResponse({
    description: 'Cursor page of roster marks',
    type: ConfiguredRosterPageDto,
  })
  @ApiResponse({ status: 404, description: 'ATTENDANCE_SESSION_NOT_FOUND' })
  roster(
    @Req() req: SchoolCapabilityRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: ConfiguredRosterQueryDto,
  ) {
    return this.sessions.roster(
      requestActorId(req),
      requestTenantId(req),
      attendanceReadAuthority(req),
      id,
      query,
    );
  }
}
