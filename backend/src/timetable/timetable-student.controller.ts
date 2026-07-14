import {
  Controller,
  Get,
  Param,
  Req,
  UseGuards,
  ParseUUIDPipe,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiParam,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { TimetableStudentService } from './timetable-student.service';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { ParentChildGuard } from '../common/guards/parent-child.guard';

const READ_ROLES = [
  UserRole.STUDENT,
  UserRole.PARENT,
  UserRole.TEACHER,
  UserRole.ADMIN,
  UserRole.SCHOOL_ADMIN,
  UserRole.PRINCIPAL,
  UserRole.HOD,
  UserRole.REGISTRAR,
] as const;

/**
 * Per-student timetable view. A student's timetable is their current class
 * section's schedule from the active timetable. Parent/student access is
 * IDOR-guarded by ParentChildGuard.
 */
@ApiTags('Timetables')
@ApiBearerAuth('supabase-jwt')
@Controller('timetables')
@UseGuards(SupabaseGuard, RolesGuard)
export class TimetableStudentController {
  constructor(private readonly service: TimetableStudentService) {}

  @Get('student/:studentId')
  @Roles(...READ_ROLES)
  @UseGuards(ParentChildGuard)
  @ApiOperation({
    summary: "A student's weekly timetable (their class section's schedule)",
  })
  @ApiParam({ name: 'studentId', format: 'uuid' })
  getStudentSchedule(
    @Param('studentId', ParseUUIDPipe) studentId: string,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.service.getStudentSchedule(req.user.sub, studentId);
  }
}
