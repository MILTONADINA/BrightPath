import { requireActorId } from '../common/require-actor-id';
import {
  Controller,
  Get,
  Post,
  Body,
  UseGuards,
  Query,
  Req,
  Param,
  ParseUUIDPipe,
} from '@nestjs/common';
import { AttendanceSessionPageDto } from './dto/attendance-session-page-response.dto';
import {
  ApiTags,
  ApiOperation,
  ApiOkResponse,
  ApiResponse,
  ApiBearerAuth,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { Request } from 'express';
import type { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { AttendanceService } from './attendance.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import {
  ATTENDANCE_STAFF_READ_ROLES,
  ATTENDANCE_WRITE_ROLES,
  capturePrincipal,
} from './attendance-access';
import { AttendanceSessionsQueryDto, CreateAttendanceSessionDto } from './dto';
import { ApiAttendanceRefusals } from './attendance-refusals-api.decorator';
import { refuseCourseSessionRequest } from './attendance-course-session.helper';
import { ReleaseJourney } from '../common/guards/release-evidence-admission.helper';
import { JOURNEY_ATTENDANCE_001 } from '../common/guards/release-journey.registry';

/**
 * Sessions = the portal's read/write view over attendance_records (one record
 * per class+date). Backs the AttendanceSessionsList directory, the
 * AttendanceSessionDetail page, the CreateSessionDialog and the
 * AttendanceSummaryCards. Split from AttendanceController to stay under the
 * 150-line controller limit. Every handler derives tenant and
 * actor from req.user via requestTenantId / requestActorId.
 */
@ApiTags('Attendance')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('attendance')
@ReleaseJourney(JOURNEY_ATTENDANCE_001)
@UseGuards(SupabaseGuard, RolesGuard)
export class AttendanceSessionsController {
  constructor(private readonly attendanceService: AttendanceService) {}

  @Get('sessions')
  @Roles(...ATTENDANCE_STAFF_READ_ROLES)
  @ApiOperation({
    summary:
      'List attendance sessions in ascending immutable id order (LIVE_KEYSET), one bounded page at a time',
  })
  @ApiOkResponse({
    description:
      'Bounded page: data plus meta (total, limit, hasMore, nextCursor)',
    type: AttendanceSessionPageDto,
  })
  listSessions(
    @Req() req: AuthenticatedRequest,
    @Query() query: AttendanceSessionsQueryDto,
  ) {
    return this.attendanceService.listSessions(
      requireActorId(req.user?.sub),
      query.limit ?? 20,
      req.authorizedRoles ?? req.userRoles ?? [],
      query.after,
    );
  }

  @Get('sessions/:id')
  @Roles(...ATTENDANCE_STAFF_READ_ROLES)
  @ApiOperation({ summary: 'Get one attendance session directly by ID' })
  @ApiResponse({ status: 200, description: 'Attendance session returned' })
  @ApiResponse({ status: 404, description: 'Attendance session not found' })
  getSession(
    @Req() req: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.attendanceService.getSession(
      requireActorId(req.user?.sub),
      id,
      req.authorizedRoles ?? req.userRoles ?? [],
    );
  }

  @Post('sessions')
  @Roles(...ATTENDANCE_WRITE_ROLES)
  @ApiOperation({
    summary: 'Create an attendance session (record) for a class section/date',
  })
  @ApiResponse({ status: 201, description: 'Attendance session created' })
  @ApiResponse({
    status: 403,
    description: 'Class section not found in tenant',
  })
  @ApiAttendanceRefusals(400)
  @ApiResponse({
    status: 409,
    description:
      'ATTENDANCE.COURSE_SESSION.UNAVAILABLE: the request names a course session (FR-009)',
  })
  createSession(@Req() req: Request, @Body() dto: CreateAttendanceSessionDto) {
    refuseCourseSessionRequest('capture', dto);
    return this.attendanceService.createSession(
      capturePrincipal(req),
      dto.class_section_id,
      dto.date,
      req.userRoles,
    );
  }

  @Get('summary/weekly')
  @Roles(...ATTENDANCE_STAFF_READ_ROLES)
  @ApiOperation({
    summary:
      "Weekly attendance summary cards (last 7 days, within the caller's attendance read scope)",
  })
  @ApiResponse({ status: 200, description: 'Weekly attendance summary' })
  getWeeklySummary(@Req() req: AuthenticatedRequest) {
    return this.attendanceService.getWeeklySummary(
      requireActorId(req.user?.sub),
      req.authorizedRoles ?? req.userRoles ?? [],
    );
  }
}
