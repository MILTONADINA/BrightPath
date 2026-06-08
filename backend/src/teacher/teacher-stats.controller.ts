import { Controller, Get, Param, UseGuards, Request } from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiParam,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { TeacherStatsService } from './teacher-stats.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';

/**
 * TeacherStatsController — teacher-scoped assignment statistics.
 *
 * Tenant is always resolved from the caller's JWT (never the path param).
 * `:teacherId` only selects WHICH teacher's data within that tenant.
 */
@ApiTags('Teacher')
@ApiBearerAuth('supabase-jwt')
@Controller('teacher')
@UseGuards(SupabaseGuard, RolesGuard)
export class TeacherStatsController {
  constructor(private readonly teacherStatsService: TeacherStatsService) {}

  @Get(':teacherId/assignment-stats')
  @Roles(UserRole.TEACHER, UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.HOD)
  @ApiOperation({ summary: 'Get assignment statistics for a teacher' })
  @ApiParam({ name: 'teacherId', description: 'Teacher user/staff id' })
  @ApiResponse({ status: 200, description: 'Assignment statistics summary' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async getAssignmentStats(
    @Param('teacherId') teacherId: string,
    @Request() req: AuthenticatedRequest,
  ) {
    const tenantId = req.tenantId ?? '';
    return this.teacherStatsService.getAssignmentStats(teacherId, tenantId);
  }
}
