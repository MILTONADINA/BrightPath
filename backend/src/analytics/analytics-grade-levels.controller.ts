import { Controller, Get, Req, UseGuards } from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiOkResponse,
  ApiResponse,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RoleScopedRequest, RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { CurrentUser } from '../auth/current-user.decorator';
import { DASHBOARD_STATS_ROLES } from './dashboard-stats-roles';
import { StatsGradeLevelsService } from './stats-grade-levels.service';
import { analyticsAccessContext } from './analytics-access-scope.helper';
import { GradeLevelOverviewRowDto } from './dto/grade-level-overview-row.dto';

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
  @ApiOkResponse({ type: [GradeLevelOverviewRowDto] })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  // Counts are served to every DASHBOARD_STATS_ROLES holder. INV-TENANCY-020:
  // avgAttendance is school-wide, so the service returns it only for grades
  // whose school a school-leadership role covers, and null otherwise.
  @Roles(...DASHBOARD_STATS_ROLES)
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
