import { Controller, Get, Query, Req, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { TeacherLmsDashboardService } from './teacher-lms-dashboard.service';
import { TeacherLimitQueryDto } from './dto/teacher-limit-query.dto';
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

/** Teacher LMS dashboard: summary counters, recent assignments, materials. */
@ApiTags('Teacher')
@ApiBearerAuth('supabase-jwt')
@Controller('teacher')
@UseGuards(SupabaseGuard, RolesGuard)
export class TeacherLmsDashboardController {
  constructor(private readonly service: TeacherLmsDashboardService) {}

  @Get('lms/dashboard')
  @Roles(...READ_ROLES)
  @ApiOperation({ summary: 'LMS dashboard summary counters for the teacher' })
  dashboard(@Req() req: AuthenticatedRequest) {
    return this.service.dashboardStats(req.user.sub);
  }

  @Get('lms/assignments/recent')
  @Roles(...READ_ROLES)
  @ApiOperation({ summary: "The teacher's recent LMS assignments" })
  recentAssignments(
    @Query() query: TeacherLimitQueryDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.service.recentAssignments(req.user.sub, query.limit);
  }

  @Get('materials/with-courses')
  @Roles(...READ_ROLES)
  @ApiOperation({ summary: 'Teacher materials joined with course info' })
  materialsWithCourses(@Req() req: AuthenticatedRequest) {
    return this.service.materialsWithCourses(req.user.sub);
  }
}
