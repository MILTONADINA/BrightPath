import {
  Controller,
  Get,
  Param,
  UseGuards,
  Req,
  ForbiddenException,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiParam,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { GradesTeacherStatsService } from './grades-teacher-stats.service';
import { GradesTeacherPerformanceService } from './grades-teacher-performance.service';
import { GradesTeacherResolverService } from './grades-teacher-resolver.service';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { AppRole, APP_ROLES } from '../auth/app-roles';

/**
 * GradesTeacherStatsController — teacher dashboard aggregates.
 *
 * Tenant is always resolved from the caller's JWT (never the path param);
 * `:teacherId` only selects which teacher's data within that tenant.
 *
 * Object-level auth: ADMIN/PRINCIPAL/HOD legitimately need a cross-teacher
 * view, so they may pass any in-tenant `:teacherId`. A plain TEACHER (no
 * leadership/admin role) is self-scoped — they may only read their own
 * dashboard, preventing enumeration of colleagues' aggregates.
 */
@ApiTags('Grades')
@ApiBearerAuth('supabase-jwt')
@Controller('grades')
@UseGuards(SupabaseGuard, RolesGuard)
export class GradesTeacherStatsController {
  /** Roles allowed to view ANY teacher's dashboard within the tenant. */
  private static readonly CROSS_TEACHER_ROLES: AppRole[] = [
    APP_ROLES.ADMIN,
    APP_ROLES.SCHOOL_ADMIN,
    APP_ROLES.PRINCIPAL,
    APP_ROLES.HOD,
  ];

  constructor(
    private readonly statsService: GradesTeacherStatsService,
    private readonly performanceService: GradesTeacherPerformanceService,
    private readonly resolver: GradesTeacherResolverService,
  ) {}

  /**
   * Throw unless the caller may read `teacherId`'s dashboard: privileged roles
   * (admin/principal/hod) get the cross-teacher view; everyone else (plain
   * TEACHER) must resolve to the same staff record as the path param.
   */
  private async assertCanViewTeacher(
    teacherId: string,
    tenantId: string,
    req: AuthenticatedRequest,
  ): Promise<void> {
    const roles = req.userRoles ?? [];
    const isPrivileged = roles.some((r) =>
      GradesTeacherStatsController.CROSS_TEACHER_ROLES.includes(r),
    );
    if (isPrivileged) return;

    const own = await this.resolver.isSameStaff(
      req.user.sub,
      teacherId,
      tenantId,
    );
    if (!own) {
      throw new ForbiddenException(
        'You may only view your own teacher dashboard',
      );
    }
  }

  @Get('teacher/:teacherId/assessment-stats')
  @Roles(UserRole.TEACHER, UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.HOD)
  @ApiOperation({ summary: 'Assessment statistics for a teacher dashboard' })
  @ApiParam({ name: 'teacherId', description: 'Teacher user/staff id' })
  @ApiResponse({ status: 200, description: 'Assessment statistics summary' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  async getAssessmentStats(
    @Param('teacherId') teacherId: string,
    @Req() req: AuthenticatedRequest,
  ) {
    const tenantId = req.tenantId ?? req.user.tenant_id ?? '';
    await this.assertCanViewTeacher(teacherId, tenantId, req);
    return this.statsService.getAssessmentStats(teacherId, tenantId);
  }

  @Get('teacher/:teacherId/class-performance')
  @Roles(UserRole.TEACHER, UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.HOD)
  @ApiOperation({ summary: 'Per-class performance overview for a teacher' })
  @ApiParam({ name: 'teacherId', description: 'Teacher user/staff id' })
  @ApiResponse({ status: 200, description: 'Per-class performance rows' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  async getClassPerformance(
    @Param('teacherId') teacherId: string,
    @Req() req: AuthenticatedRequest,
  ) {
    const tenantId = req.tenantId ?? req.user.tenant_id ?? '';
    await this.assertCanViewTeacher(teacherId, tenantId, req);
    return this.performanceService.getClassPerformance(teacherId, tenantId);
  }
}
