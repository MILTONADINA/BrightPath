import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  UseGuards,
  Request,
  ForbiddenException,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiParam,
  ApiBearerAuth,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { TeacherStatsService } from './teacher-stats.service';
import { GradesTeacherResolverService } from '../grades/grades-teacher-resolver.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { AppRole, APP_ROLES } from '../auth/app-roles';
import { requireTenantId } from '../common/require-tenant-id';

/**
 * TeacherStatsController — teacher-scoped assignment statistics.
 *
 * Tenant is always resolved from the caller's JWT (never the path param).
 * `:teacherId` only selects WHICH teacher's data within that tenant.
 *
 * Object-level auth: ADMIN/PRINCIPAL/HOD legitimately need a cross-teacher
 * view, so they may pass any in-tenant `:teacherId`. A plain TEACHER (no
 * leadership/admin role) is self-scoped — they may only read their own
 * assignment stats, preventing enumeration of colleagues' grading workload.
 */
@ApiTags('Teacher')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('teacher')
@UseGuards(SupabaseGuard, RolesGuard)
export class TeacherStatsController {
  /** Roles allowed to view ANY teacher's stats within the tenant. */
  private static readonly CROSS_TEACHER_ROLES: AppRole[] = [
    APP_ROLES.ADMIN,
    APP_ROLES.SCHOOL_ADMIN,
    APP_ROLES.PRINCIPAL,
    APP_ROLES.HOD,
  ];

  constructor(
    private readonly teacherStatsService: TeacherStatsService,
    private readonly resolver: GradesTeacherResolverService,
  ) {}

  /**
   * Throw unless the caller may read `teacherId`'s stats: privileged roles
   * (admin/principal/hod) get the cross-teacher view; everyone else (plain
   * TEACHER) must resolve to the same staff record as the path param.
   */
  private async assertCanViewTeacher(
    teacherId: string,
    tenantId: string,
    req: RoleScopedRequest,
  ): Promise<void> {
    const roles = req.authorizedRoles ?? req.userRoles ?? [];
    const isPrivileged = roles.some((r) =>
      TeacherStatsController.CROSS_TEACHER_ROLES.includes(r),
    );
    if (isPrivileged) {
      await this.resolver.assertCrossTeacherScope(
        req.user.sub,
        teacherId,
        tenantId,
      );
      return;
    }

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

  @Get(':teacherId/assignment-stats')
  @Roles(UserRole.TEACHER, UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.HOD)
  @ApiOperation({ summary: 'Get assignment statistics for a teacher' })
  @ApiParam({ name: 'teacherId', description: 'Teacher user/staff id' })
  @ApiResponse({ status: 200, description: 'Assignment statistics summary' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  async getAssignmentStats(
    @Param('teacherId', ParseUUIDPipe) teacherId: string,
    @Request() req: RoleScopedRequest,
  ) {
    const tenantId = requireTenantId(req.tenantId ?? req.user.tenant_id);
    await this.assertCanViewTeacher(teacherId, tenantId, req);
    return this.teacherStatsService.getAssignmentStats(teacherId, tenantId);
  }
}
