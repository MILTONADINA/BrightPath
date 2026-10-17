import { Controller, Get, Req, UseGuards } from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiResponse,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RoleScopedRequest, RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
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
