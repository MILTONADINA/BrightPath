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
  ApiResponse,
} from '@nestjs/swagger';
import { TimetableStudentService } from './timetable-student.service';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { ParentChildGuard } from '../common/guards/parent-child.guard';
import { AdmitsGuardian } from '../auth/role-grants/guardian-route';
import { TIMETABLE_STUDENT_READ_ROLES } from './timetable-policy.roles';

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
  @AdmitsGuardian()
  @Roles(...TIMETABLE_STUDENT_READ_ROLES)
  @UseGuards(ParentChildGuard)
  @ApiOperation({
    summary: "A student's weekly timetable (their class section's schedule)",
  })
  @ApiParam({ name: 'studentId', format: 'uuid' })
  @ApiResponse({
    status: 200,
    description: "The student's weekly timetable entries",
  })
  @ApiResponse({ status: 404, description: 'Student not found' })
  getStudentSchedule(
    @Param('studentId', ParseUUIDPipe) studentId: string,
    @Req() req: AuthenticatedRequest,
  ) {
    const school = (req as { guardianSchool?: string }).guardianSchool;
    return this.service.getStudentSchedule(
      req.user.sub,
      studentId,
      ...(school ? [school] : []),
    );
  }
}
