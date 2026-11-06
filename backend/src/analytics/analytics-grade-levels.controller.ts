import { Controller, Get, Req, UseGuards } from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiResponse,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RoleScopedRequest, RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { CurrentUser } from '../auth/current-user.decorator';
import { DASHBOARD_STATS_ROLES } from './dashboard-stats-roles';
import { StatsGradeLevelsService } from './stats-grade-levels.service';
import { analyticsAccessContext } from './analytics-access-scope.helper';

@ApiTags('Analytics')
@ApiBearerAuth('supabase-jwt')
@Controller('analytics')
@UseGuards(SupabaseGuard, RolesGuard)
export class AnalyticsGradeLevelsController {
  constructor(private readonly gradeLevelsService: StatsGradeLevelsService) {}

  @Get('grade-levels/overview')
  @ApiOperation({
    summary:
      'Per-grade-level enrollment, class count and 30-day attendance for the headteacher dashboard',
  })
  @ApiResponse({ status: 200, description: 'Success' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  // INV-TENANCY-020: avgAttendance per grade level is a school-wide figure, so
  // TEACHER (admitted to DASHBOARD_STATS_ROLES for the home dashboard) is excluded here.
  @Roles(...DASHBOARD_STATS_ROLES.filter((role) => role !== UserRole.TEACHER))
  async getGradeLevelOverview(
    @CurrentUser() user: { userId: string },
    @Req() req: RoleScopedRequest,
  ) {
    return this.gradeLevelsService.getGradeLevelOverview(
      user.userId,
      analyticsAccessContext(req),
    );
  }
}
