import {
  Controller,
  Get,
  Param,
  ParseIntPipe,
  UseGuards,
  Req,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiParam,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { KcseAnalyticsService } from './kcse-analytics.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RoleScopedRequest, RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { analyticsAccessContext } from './analytics-access-scope.helper';

/**
 * KcseAnalyticsController — aggregated Kenya KCSE results for a year
 * (GET /analytics/kcse/:year). Read-only, tenant-scoped from the JWT subject.
 * Powers the portal KCSEAnalytics.tsx page.
 */
@ApiTags('Analytics')
@ApiBearerAuth('supabase-jwt')
@Controller('analytics/kcse')
@UseGuards(SupabaseGuard, RolesGuard)
export class KcseAnalyticsController {
  constructor(private readonly service: KcseAnalyticsService) {}

  @Get(':year')
  @Roles(
    UserRole.ADMIN,
    UserRole.PRINCIPAL,
    UserRole.DEPUTY_ACADEMICS,
    UserRole.DIRECTOR_OF_STUDIES,
    UserRole.EXAM_OFFICER,
    UserRole.TEACHER,
  )
  @ApiOperation({ summary: 'Aggregate KCSE results for a year' })
  @ApiParam({ name: 'year', example: 2025 })
  @ApiResponse({
    status: 200,
    description: 'KCSE analytics returned (or null)',
  })
  getYear(
    @Param('year', ParseIntPipe) year: number,
    @Req() req: RoleScopedRequest,
  ) {
    return this.service.getYear(
      req.user.sub,
      year,
      analyticsAccessContext(req),
    );
  }
}
