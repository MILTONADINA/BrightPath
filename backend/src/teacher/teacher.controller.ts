import { Controller, Get, UseGuards, Query, Request } from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { TeacherService } from './teacher.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { teacherCallerFromRequest } from './teacher-caller';
import { requireTenantId } from '../common/require-tenant-id';

/**
 * TeacherController — profile, timetable, stats, current term.
 *
 * Class/roster routes      → TeacherClassesController     (teacher-classes.controller.ts)
 * Assessments/grade routes → TeacherAssessmentsController (teacher-assessments.controller.ts)
 * Analytics/parents routes → TeacherAnalyticsController   (teacher-analytics.controller.ts)
 * Homework/assignments     → TeacherHomeworkController    (teacher-homework.controller.ts)
 */
@ApiTags('Teacher')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('teacher')
@UseGuards(SupabaseGuard, RolesGuard)
export class TeacherController {
  constructor(private readonly teacherService: TeacherService) {}

  @Get('profile')
  @Roles(UserRole.TEACHER, UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Get teacher staff profile' })
  @ApiResponse({ status: 200, description: 'Teacher staff record' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 404, description: 'Staff record not found' })
  async getStaffRecord(@Request() req: RoleScopedRequest) {
    const tenantId = requireTenantId(req.tenantId);
    return this.teacherService.getStaffRecord(req.user.sub, tenantId);
  }

  @Get('timetable')
  @Roles(UserRole.TEACHER, UserRole.ADMIN)
  @ApiOperation({ summary: 'Get teacher timetable' })
  @ApiResponse({ status: 200, description: 'Teacher timetable entries' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async getTimetable(
    @Request() req: RoleScopedRequest,
    @Query('date') date?: string,
  ) {
    const tenantId = requireTenantId(req.tenantId);
    return this.teacherService.getTimetable(req.user.sub, tenantId, date);
  }

  @Get('stats')
  @Roles(UserRole.TEACHER, UserRole.ADMIN)
  @ApiOperation({ summary: 'Get teacher dashboard statistics' })
  @ApiResponse({ status: 200, description: 'Teacher statistics summary' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async getTeacherStats(@Request() req: RoleScopedRequest) {
    const tenantId = requireTenantId(req.tenantId);
    return this.teacherService.getTeacherStats(
      req.user.sub,
      tenantId,
      teacherCallerFromRequest(req),
    );
  }

  @Get('term')
  @Roles(UserRole.TEACHER, UserRole.ADMIN)
  @ApiOperation({ summary: 'Get current academic term' })
  @ApiResponse({ status: 200, description: 'Current term details' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async getCurrentTerm(@Request() req: RoleScopedRequest) {
    const tenantId = requireTenantId(req.tenantId);
    const staff = await this.teacherService.getStaffRecord(
      req.user.sub,
      tenantId,
    );
    if (!staff) return null;
    return this.teacherService.getCurrentTerm(staff.tenant_id);
  }
}
