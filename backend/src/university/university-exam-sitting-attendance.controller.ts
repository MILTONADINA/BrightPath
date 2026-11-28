import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { EXAM_ADMIN_ROLES } from './university-exams.roles';
import { universityAuthorizationContext } from './university-authorization-context.helper';
import { UniversityExamSittingAttendanceService } from './university-exam-sitting-attendance.service';
import { RecordSittingAttendanceDto } from './dto/university-exam-sitting-attendance.dto';
import { RequiresExamCapability } from './university-exam-capability.guard';
import { UniversityExamSittingAttendanceView } from './dto/university-exam-schedule-response.dto';

/** FR-020 sitting attendance records for a published slot. */
@ApiTags('University')
@ApiBearerAuth('supabase-jwt')
@Controller('university/exams/timetable')
@UseGuards(SupabaseGuard, RolesGuard)
export class UniversityExamSittingAttendanceController {
  constructor(
    private readonly attendance: UniversityExamSittingAttendanceService,
  ) {}

  @Post(':id/attendance')
  @Roles(...EXAM_ADMIN_ROLES)
  @RequiresExamCapability('EXAM_ATTENDANCE_RECORD')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary:
      'Record one immutable sitting attendance row for a seated candidate',
  })
  @ApiResponse({
    status: 201,
    type: UniversityExamSittingAttendanceView,
    description: 'Attendance recorded or replayed',
  })
  @ApiResponse({
    status: 409,
    description: 'Unpublished slot, no seat, or attendance already recorded',
  })
  recordAttendance(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: RecordSittingAttendanceDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.attendance.record(universityAuthorizationContext(req), id, dto);
  }
}
