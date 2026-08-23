import {
  Controller,
  Get,
  Post,
  Body,
  UseGuards,
  Query,
  Req,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { Request } from 'express';
import { AttendanceService } from './attendance.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import {
  ATTENDANCE_STAFF_READ_ROLES,
  ATTENDANCE_WRITE_ROLES,
} from './attendance-access';
import { AttendanceSessionsQueryDto, CreateAttendanceSessionDto } from './dto';

/**
 * Sessions = the portal's read/write view over attendance_records (one record
 * per class+date). Backs the AttendanceSessionsList directory, the
 * AttendanceSessionDetail page, the CreateSessionDialog and the
 * AttendanceSummaryCards. Split from AttendanceController to stay under the
 * 150-line controller limit. Every handler derives tenant from req.user.sub.
 */
@ApiTags('Attendance')
@ApiBearerAuth('supabase-jwt')
@Controller('attendance')
@UseGuards(SupabaseGuard, RolesGuard)
export class AttendanceSessionsController {
  constructor(private readonly attendanceService: AttendanceService) {}

  @Get('sessions')
  @Roles(...ATTENDANCE_STAFF_READ_ROLES)
  @ApiOperation({
    summary: 'List recent attendance sessions (records) for the directory',
  })
  @ApiResponse({ status: 200, description: 'Attendance sessions returned' })
  listSessions(
    @Req() req: Request,
    @Query() query: AttendanceSessionsQueryDto,
  ) {
    return this.attendanceService.listSessions(
      req.user!.sub,
      query.limit ?? 20,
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
  createSession(@Req() req: Request, @Body() dto: CreateAttendanceSessionDto) {
    return this.attendanceService.createSession(
      req.user!.sub,
      dto.class_section_id,
      dto.date,
      req.userRoles,
    );
  }

  @Get('summary/weekly')
  @Roles(...ATTENDANCE_STAFF_READ_ROLES)
  @ApiOperation({
    summary: 'Weekly attendance summary cards (last 7 days, tenant-wide)',
  })
  @ApiResponse({ status: 200, description: 'Weekly attendance summary' })
  getWeeklySummary(@Req() req: Request) {
    return this.attendanceService.getWeeklySummary(req.user!.sub);
  }
}
