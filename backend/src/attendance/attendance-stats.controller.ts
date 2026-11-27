import {
  Controller,
  Get,
  UseGuards,
  Param,
  Query,
  Req,
  ParseUUIDPipe,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiParam,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { AttendanceService } from './attendance.service';
import type { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { assertAttendanceTeacherScope } from './attendance-teacher-scope.helper';
import { dateOnlyAtUtcMidnight } from './attendance-stats-date.helper';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import {
  ATTENDANCE_SCHOOL_WIDE_READ_ROLES,
  ATTENDANCE_STAFF_READ_ROLES,
} from './attendance-access';
import { ParentChildGuard } from '../common/guards/parent-child.guard';
import {
  AttendanceStatsQueryDto,
  AttendanceTrendsQueryDto,
  ClassStatsQueryDto,
} from './dto';
import { ReleaseJourney } from '../common/guards/release-evidence-admission.helper';
import { JOURNEY_ATTENDANCE_001 } from '../common/guards/release-journey.registry';

@ApiTags('Attendance')
@ApiBearerAuth('supabase-jwt')
@Controller('attendance')
@ReleaseJourney(JOURNEY_ATTENDANCE_001)
@UseGuards(SupabaseGuard, RolesGuard)
export class AttendanceStatsController {
  constructor(private readonly attendanceService: AttendanceService) {}

  @Get('stats/student/:studentId')
  @Roles(...ATTENDANCE_STAFF_READ_ROLES, UserRole.STUDENT, UserRole.PARENT)
  @UseGuards(ParentChildGuard)
  @ApiOperation({ summary: 'Get attendance statistics for a specific student' })
  @ApiResponse({ status: 403, description: 'Parent not linked to this student' }) // prettier-ignore
  @ApiResponse({ status: 404, description: 'Attendance learner not found' })
  @ApiParam({ name: 'studentId', format: 'uuid' })
  @ApiResponse({
    status: 200,
    description:
      'Student attendance stats (present, absent, late counts and rates)',
  })
  getStudentStats(
    @Req() req: AuthenticatedRequest,
    @Param('studentId', ParseUUIDPipe) studentId: string,
    @Query() query: AttendanceStatsQueryDto,
  ) {
    return this.attendanceService.getStudentStats(
      req.user.sub,
      studentId,
      query.startDate ? new Date(query.startDate) : undefined,
      query.endDate ? new Date(query.endDate) : undefined,
      req.authorizedRoles ?? req.userRoles ?? [],
    );
  }

  @Get('stats/class/:classId')
  @Roles(...ATTENDANCE_STAFF_READ_ROLES)
  @ApiOperation({ summary: 'Get attendance statistics for a class' })
  @ApiParam({ name: 'classId', format: 'uuid' })
  @ApiResponse({ status: 404, description: 'Attendance class not found' })
  @ApiResponse({
    status: 200,
    description: 'Class attendance stats (per-student breakdown)',
  })
  getClassStats(
    @Req() req: AuthenticatedRequest,
    @Param('classId', ParseUUIDPipe) classId: string,
    @Query() query: ClassStatsQueryDto,
  ) {
    return this.attendanceService.getClassStats(
      req.user.sub,
      classId,
      dateOnlyAtUtcMidnight(query.date),
      req.authorizedRoles ?? req.userRoles ?? [],
    );
  }

  @Get('stats/school')
  @Roles(...ATTENDANCE_SCHOOL_WIDE_READ_ROLES)
  @ApiOperation({ summary: 'Get school-wide attendance statistics' })
  @ApiResponse({ status: 200, description: 'School attendance summary' })
  getSchoolStats(
    @Req() req: RoleScopedRequest,
    @Query() query: ClassStatsQueryDto,
  ) {
    return this.attendanceService.getSchoolStats(
      req.user.sub,
      dateOnlyAtUtcMidnight(query.date),
      req.organizationScope,
    );
  }

  @Get('stats/teacher/:teacherId')
  @Roles(...ATTENDANCE_STAFF_READ_ROLES)
  @ApiOperation({
    summary: 'Get attendance statistics for classes taught by a teacher',
  })
  @ApiParam({ name: 'teacherId', format: 'uuid' })
  @ApiResponse({
    status: 200,
    description: 'Teacher attendance stats across their classes',
  })
  @ApiResponse({ status: 404, description: 'Attendance teacher not found' })
  getTeacherStats(
    @Req() req: RoleScopedRequest,
    @Param('teacherId', ParseUUIDPipe) teacherId: string,
  ) {
    // @Roles says the caller is A teacher; it does not say this is THEIR
    // dashboard. Without this a plain teacher could read any colleague's.
    assertAttendanceTeacherScope(req.userRoles, req.user.sub, teacherId);
    return this.attendanceService.getTeacherStats(
      req.user.sub,
      teacherId,
      req.organizationScope,
    );
  }

  @Get('trends')
  @Roles(...ATTENDANCE_SCHOOL_WIDE_READ_ROLES)
  @ApiOperation({ summary: 'Get attendance trends over a period' })
  @ApiResponse({
    status: 200,
    description: 'Daily attendance rates over the specified period',
  })
  getTrends(
    @Req() req: RoleScopedRequest,
    @Query() query: AttendanceTrendsQueryDto,
  ) {
    return this.attendanceService.getTrends(
      req.user.sub,
      query.days ?? 7,
      req.organizationScope,
    );
  }
}
