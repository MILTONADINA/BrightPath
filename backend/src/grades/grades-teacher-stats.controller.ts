import { Controller, Get, Param, UseGuards, Req } from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiParam,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { GradesTeacherStatsService } from './grades-teacher-stats.service';
import { GradesTeacherPerformanceService } from './grades-teacher-performance.service';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';

/**
 * GradesTeacherStatsController — teacher dashboard aggregates.
 *
 * Tenant is always resolved from the caller's JWT (never the path param);
 * `:teacherId` only selects which teacher's data within that tenant.
 */
@ApiTags('Grades')
@ApiBearerAuth('supabase-jwt')
@Controller('grades')
@UseGuards(SupabaseGuard, RolesGuard)
export class GradesTeacherStatsController {
  constructor(
    private readonly statsService: GradesTeacherStatsService,
    private readonly performanceService: GradesTeacherPerformanceService,
  ) {}

  @Get('teacher/:teacherId/assessment-stats')
  @Roles(UserRole.TEACHER, UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.HOD)
  @ApiOperation({ summary: 'Assessment statistics for a teacher dashboard' })
  @ApiParam({ name: 'teacherId', description: 'Teacher user/staff id' })
  @ApiResponse({ status: 200, description: 'Assessment statistics summary' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  getAssessmentStats(
    @Param('teacherId') teacherId: string,
    @Req() req: AuthenticatedRequest,
  ) {
    const tenantId = req.tenantId ?? req.user.tenant_id ?? '';
    return this.statsService.getAssessmentStats(teacherId, tenantId);
  }

  @Get('teacher/:teacherId/class-performance')
  @Roles(UserRole.TEACHER, UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.HOD)
  @ApiOperation({ summary: 'Per-class performance overview for a teacher' })
  @ApiParam({ name: 'teacherId', description: 'Teacher user/staff id' })
  @ApiResponse({ status: 200, description: 'Per-class performance rows' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  getClassPerformance(
    @Param('teacherId') teacherId: string,
    @Req() req: AuthenticatedRequest,
  ) {
    const tenantId = req.tenantId ?? req.user.tenant_id ?? '';
    return this.performanceService.getClassPerformance(teacherId, tenantId);
  }
}
