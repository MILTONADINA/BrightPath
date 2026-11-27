import { Controller, Get, Query, UseGuards, Req } from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { GradesAssessmentsListService } from './grades-assessments-list.service';
import { GradeStatsQueryDto } from './dto/grade-stats-query.dto';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { requireTenantId } from '../common/require-tenant-id';

/**
 * GradesStatsController — `/grades/stats`. Returns, for a given term, the
 * per-assessment count of entered grade rows. Backs the principal dashboard's
 * grade-completion widget. Tenant is always resolved from the JWT.
 *
 * Lives in its own controller (rather than GradesReadController) purely to keep
 * each controller under the line budget.
 */
@ApiTags('Grades')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('grades')
@UseGuards(SupabaseGuard, RolesGuard)
export class GradesStatsController {
  constructor(private readonly assessmentsList: GradesAssessmentsListService) {}

  @Get('stats')
  @Roles(
    UserRole.TEACHER,
    UserRole.ADMIN,
    UserRole.SCHOOL_ADMIN,
    UserRole.PRINCIPAL,
    UserRole.HOD,
    UserRole.EXAM_OFFICER,
    UserRole.DEPUTY_ACADEMICS,
    UserRole.DIRECTOR_OF_STUDIES,
  )
  @ApiOperation({
    summary: 'Per-assessment count of entered grades for a term',
  })
  @ApiResponse({
    status: 200,
    description: '[{ assessment_id, entered_count }]',
  })
  gradeStats(
    @Query() query: GradeStatsQueryDto,
    @Req() req: AuthenticatedRequest,
  ) {
    const tenantId = requireTenantId(req.user.tenant_id);
    return this.assessmentsList.gradeStatsByTerm(tenantId, query.termId, {
      userId: req.user.sub,
      roles: req.authorizedRoles ?? req.userRoles ?? [],
    });
  }
}
