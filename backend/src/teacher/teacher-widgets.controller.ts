import { Controller, Get, Req, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { TeacherWidgetsService } from './teacher-widgets.service';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';

const READ_ROLES = [
  UserRole.TEACHER,
  UserRole.ADMIN,
  UserRole.SCHOOL_ADMIN,
  UserRole.PRINCIPAL,
  UserRole.HOD,
] as const;

/** Teacher dashboard widgets: class performance, grading tasks, upcoming classes. */
@ApiTags('Teacher')
@ApiBearerAuth('supabase-jwt')
@Controller('teacher')
@UseGuards(SupabaseGuard, RolesGuard)
export class TeacherWidgetsController {
  constructor(private readonly service: TeacherWidgetsService) {}

  @Get('widgets/class-performance')
  @Roles(...READ_ROLES)
  @ApiOperation({ summary: 'Average score + roster size per taught class' })
  classPerformance(@Req() req: AuthenticatedRequest) {
    return this.service.classPerformance(req.user.sub);
  }

  @Get('widgets/grading-tasks')
  @Roles(...READ_ROLES)
  @ApiOperation({ summary: 'Assignments with submissions awaiting grading' })
  gradingTasks(@Req() req: AuthenticatedRequest) {
    return this.service.gradingTasks(req.user.sub);
  }

  @Get('widgets/upcoming-classes')
  @Roles(...READ_ROLES)
  @ApiOperation({ summary: "Today's timetable entries for the teacher" })
  upcomingClasses(@Req() req: AuthenticatedRequest) {
    return this.service.upcomingClasses(req.user.sub);
  }
}
