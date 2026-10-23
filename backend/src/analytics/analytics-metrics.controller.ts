import {
  Controller,
  Get,
  Put,
  Body,
  UseGuards,
  Query,
  Req,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiResponse,
} from '@nestjs/swagger';
import { StatsService } from './stats.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RoleScopedRequest, RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { CurrentUser } from '../auth/current-user.decorator';
import { RecentSignupDto } from './dto/analytics-onboarding-response.dto';
import { SignupsQueryDto } from './dto/signups-query.dto';
import { UpdateValidationRulesDto } from './dto/update-validation-rules.dto';
import { analyticsAccessContext } from './analytics-access-scope.helper';

/**
 * Analytics Metrics Controller
 * Handles school stats, signups, system metrics.
 */
@ApiTags('Analytics')
@ApiBearerAuth('supabase-jwt')
@Controller('analytics')
@UseGuards(SupabaseGuard, RolesGuard)
export class AnalyticsMetricsController {
  constructor(private readonly statsService: StatsService) {}

  @Get('school/stats')
  @ApiOperation({ summary: 'Get school statistics' })
  @ApiResponse({ status: 200, description: 'Success' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Role or tenant not permitted' })
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.SCHOOL_ADMIN)
  async getSchoolStats(
    @CurrentUser() user: { userId: string },
    @Req() req: RoleScopedRequest,
  ) {
    return this.statsService.getDashboardStats(
      user.userId,
      req.userRoles ?? [],
      analyticsAccessContext(req),
    );
  }

  @Get('signups/recent')
  @ApiOperation({ summary: 'Get recent signups' })
  @ApiResponse({
    status: 200,
    description: 'Success',
    type: [RecentSignupDto],
  })
  @ApiResponse({
    status: 400,
    description: 'days outside 1-366 or not an integer',
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Role not permitted' })
  @Roles(UserRole.ADMIN, UserRole.SCHOOL_ADMIN)
  async getRecentSignups(
    @CurrentUser() user: { userId: string },
    // SignupsQueryDto bounds days to 1-366 so a huge or non-integer value is a
    // 400 instead of an Invalid Date reaching the date math → Prisma 500.
    @Query() query: SignupsQueryDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.statsService.getRecentSignups(
      user.userId,
      query.days ?? 30,
      analyticsAccessContext(req),
    );
  }

  @Get('validation-rules')
  @ApiOperation({ summary: 'Fetch validation rules' })
  @ApiResponse({ status: 200, description: 'Success' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Role or tenant not permitted' })
  @Roles(UserRole.ADMIN, UserRole.SCHOOL_ADMIN)
  async fetchValidationRules(@CurrentUser() user: { userId: string }) {
    return this.statsService.fetchValidationRules(user.userId);
  }

  @Put('validation-rules')
  @ApiOperation({ summary: 'Update validation rules' })
  @ApiResponse({ status: 200, description: 'Validation rules updated' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Role or tenant not permitted' })
  @Roles(UserRole.ADMIN, UserRole.SCHOOL_ADMIN)
  async updateValidationRules(
    @CurrentUser() user: { userId: string },
    @Body() dto: UpdateValidationRulesDto,
  ) {
    return this.statsService.updateValidationRules(user.userId, dto);
  }

  @Get('usage/realtime')
  @ApiOperation({
    summary:
      'Calculate current plan-usage metrics (api_calls is not tracked and returns null)',
  })
  @ApiResponse({ status: 200, description: 'Success' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Role or tenant not permitted' })
  @Roles(UserRole.ADMIN, UserRole.SCHOOL_ADMIN)
  async calculateRealTimeUsage(@CurrentUser() user: { userId: string }) {
    return this.statsService.calculateRealTimeUsage(user.userId);
  }

  @Get('student/enrollment-stats')
  @ApiOperation({ summary: 'Get student enrollment statistics' })
  @ApiResponse({ status: 200, description: 'Success' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Role or tenant not permitted' })
  @Roles(UserRole.ADMIN)
  async getStudentEnrollmentStats(@Req() req: RoleScopedRequest) {
    // Tenant-scoped: a school ADMIN sees only their own tenant's enrollment
    // counts, never the platform-wide aggregate (audit F-014).
    const context = analyticsAccessContext(req);
    return this.statsService.getStudentEnrollmentStats(
      context.tenantId,
      context,
    );
  }

  @Get('onboarding/funnel')
  @ApiOperation({ summary: 'Get onboarding funnel data' })
  @ApiResponse({ status: 200, description: 'Success' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Role or tenant not permitted' })
  @Roles(UserRole.ADMIN)
  async getOnboardingFunnelData(@Req() req: RoleScopedRequest) {
    // Tenant-scoped (audit F-014).
    return this.statsService.getOnboardingFunnelData(
      analyticsAccessContext(req).tenantId,
    );
  }
}
