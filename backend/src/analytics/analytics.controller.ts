import {
  Controller,
  Get,
  Post,
  UseGuards,
  Query,
  Req,
  ParseUUIDPipe,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiProperty,
  ApiPropertyOptional,
  ApiResponse,
} from '@nestjs/swagger';
import { IsString, IsNotEmpty, IsOptional, IsObject } from 'class-validator';
import { StatsService } from './stats.service';
import { InsightsService } from './insights.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { CurrentUser } from '../auth/current-user.decorator';
import { DASHBOARD_STATS_ROLES } from './dashboard-stats-roles';
// Qualified so Swagger publishes event/metadata, not organization eventType/stepName.
export class AnalyticsTrackOnboardingEventDto {
  @ApiProperty({ description: 'Event name' })
  @IsString()
  @IsNotEmpty()
  event!: string;

  @ApiPropertyOptional({ description: 'Event metadata' })
  @IsOptional()
  @IsObject()
  metadata?: Record<string, unknown>;
}

@ApiTags('Analytics')
@ApiBearerAuth('supabase-jwt')
@Controller('analytics')
@UseGuards(SupabaseGuard, RolesGuard)
export class AnalyticsController {
  constructor(
    private readonly statsService: StatsService,
    private readonly insightsService: InsightsService,
  ) {}

  @Get('dashboard/stats')
  @ApiOperation({ summary: 'Get dashboard statistics' })
  @ApiResponse({ status: 200, description: 'Success' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @Roles(...DASHBOARD_STATS_ROLES)
  async getDashboardStats(
    @CurrentUser() user: { userId: string },
    @Req() req: { userRoles?: string[] },
  ) {
    // Forward the caller's roles so the service field-scopes school-wide revenue
    // + collection rate to finance/leadership roles only (TEACHER must not see).
    return this.statsService.getDashboardStats(
      user.userId,
      req.userRoles ?? [],
    );
  }

  @Get('insights')
  @ApiOperation({
    summary:
      'Get AI-powered school insights (cached 1hr, rate-limited 10/hr per tenant)',
  })
  @ApiResponse({ status: 200, description: 'Success' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.SCHOOL_ADMIN)
  async getInsights(
    @CurrentUser() user: { userId: string; tenant_id?: string },
  ) {
    const tenantId = user.tenant_id;
    if (!tenantId) return { insights: [] };
    return { insights: await this.insightsService.getInsights(tenantId) };
  }

  @Post('insights/refresh')
  @ApiOperation({ summary: 'Clear insights cache and regenerate' })
  @ApiResponse({ status: 201, description: 'Created successfully' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.SCHOOL_ADMIN)
  refreshInsights(@CurrentUser() user: { userId: string; tenant_id?: string }) {
    const tenantId = user.tenant_id;
    if (!tenantId) return { cleared: false };
    this.insightsService.clearCache(tenantId);
    return { cleared: true };
  }

  @Get('attendance/trends')
  @ApiOperation({ summary: 'Get attendance trends' })
  @ApiResponse({ status: 200, description: 'Success' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @Roles(
    UserRole.ADMIN,
    UserRole.TEACHER,
    UserRole.PRINCIPAL,
    UserRole.SCHOOL_ADMIN,
  )
  async getAttendanceTrends(
    @CurrentUser() user: { userId: string },
    @Query('days') days?: number,
  ) {
    return this.statsService.getAttendanceTrends(
      user.userId,
      Math.min(Math.max(Math.floor(Number(days)) || 30, 1), 366), // clamp: unbounded days => full-scan DoS
    );
  }

  @Get('finance/trends')
  @ApiOperation({ summary: 'Get financial trends' })
  @ApiResponse({ status: 200, description: 'Success' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @Roles(
    UserRole.ADMIN,
    UserRole.FINANCE,
    UserRole.PRINCIPAL,
    UserRole.SCHOOL_ADMIN,
  )
  async getFinancialTrends(
    @CurrentUser() user: { userId: string },
    @Query('months') months?: number,
  ) {
    return this.statsService.getFinancialTrends(
      user.userId,
      Math.min(Math.max(Math.floor(Number(months)) || 12, 1), 60), // clamp: unbounded months => full-scan DoS
    );
  }

  @Get('academic/performance')
  @ApiOperation({ summary: 'Get academic performance data' })
  @ApiResponse({ status: 200, description: 'Success' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @Roles(
    UserRole.ADMIN,
    UserRole.TEACHER,
    UserRole.PRINCIPAL,
    UserRole.SCHOOL_ADMIN,
  )
  async getAcademicPerformance(
    @CurrentUser() user: { userId: string },
    @Query('termId', new ParseUUIDPipe({ optional: true })) termId?: string,
  ) {
    return this.statsService.getAcademicPerformance(user.userId, termId);
  }
}
