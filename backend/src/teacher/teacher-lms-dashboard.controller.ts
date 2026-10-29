import { Controller, Get, Query, Req, UseGuards } from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiOkResponse,
  ApiResponse,
} from '@nestjs/swagger';
import { MaterialPageQueryDto } from '../lms/dto/material-page-query.dto';
import { toMaterialPage } from '../lms/material-page.helper';
import { TeacherLmsDashboardService } from './teacher-lms-dashboard.service';
import { TeacherMaterialWithCourseResponseDto } from './dto/teacher-material-with-course-response.dto';
import { TeacherLimitQueryDto } from './dto/teacher-limit-query.dto';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { requireActorId } from '../common/require-actor-id';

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
    return this.service.dashboardStats(requireActorId(req.user?.sub));
  }

  @Get('lms/assignments/recent')
  @Roles(...READ_ROLES)
  @ApiOperation({ summary: "The teacher's recent LMS assignments" })
  recentAssignments(
    @Query() query: TeacherLimitQueryDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.service.recentAssignments(
      requireActorId(req.user?.sub),
      query.limit,
    );
  }

  @Get('materials/with-courses')
  @Roles(...READ_ROLES)
  @ApiOperation({ summary: 'Teacher materials joined with course info' })
  @ApiOkResponse({
    description: 'One page (at most 100) of materials',
    type: [TeacherMaterialWithCourseResponseDto],
  })
  @ApiResponse({ status: 400, description: 'Invalid paging' })
  materialsWithCourses(
    @Req() req: AuthenticatedRequest,
    @Query() query: MaterialPageQueryDto,
  ) {
    return this.service.materialsWithCourses(
      requireActorId(req.user?.sub),
      toMaterialPage(query),
    );
  }
}
