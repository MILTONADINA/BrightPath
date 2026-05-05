import { Controller, Get, Post, Body, UseGuards, Query } from '@nestjs/common';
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
import { CreateOnboardingStateDto } from './dto/create-onboarding-state.dto';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { CurrentUser } from '../auth/current-user.decorator';

export class TrackOnboardingEventDto {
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
  @Roles(
    UserRole.ADMIN,
    UserRole.TEACHER,
    UserRole.PRINCIPAL,
    UserRole.SCHOOL_ADMIN,
  )
  async getDashboardStats(@CurrentUser() user: { userId: string }) {
    return this.statsService.getDashboardStats(user.userId);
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
  async refreshInsights(
    @CurrentUser() user: { userId: string; tenant_id?: string },
  ) {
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
      days ? Number(days) : 30,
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
      months ? Number(months) : 12,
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
    @Query('termId') termId?: string,
  ) {
    return this.statsService.getAcademicPerformance(user.userId, termId);
  }

  @Get('onboarding/stats')
  @ApiOperation({ summary: 'Get onboarding statistics' })
  @ApiResponse({ status: 200, description: 'Success' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @Roles(UserRole.ADMIN, UserRole.SCHOOL_ADMIN)
  async getOnboardingStats(@CurrentUser() user: { userId: string }) {
    return this.statsService.getOnboardingStats(user.userId);
  }

  @Get('onboarding/incomplete')
  @ApiOperation({ summary: 'Get incomplete onboarding status' })
  @ApiResponse({ status: 200, description: 'Success' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @Roles(
    UserRole.ADMIN,
    UserRole.SCHOOL_ADMIN,
    UserRole.OWNER,
    UserRole.TEACHER,
    UserRole.STUDENT,
    UserRole.PARENT,
  )
  getIncompleteOnboarding(@CurrentUser() _user: { userId: string }) {
    return null;
  }

  @Post('onboarding/state')
  @ApiOperation({ summary: 'Create onboarding state' })
  @ApiResponse({ status: 201, description: 'Created successfully' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @Roles(
    UserRole.ADMIN,
    UserRole.SCHOOL_ADMIN,
    UserRole.OWNER,
    UserRole.TEACHER,
    UserRole.STUDENT,
    UserRole.PARENT,
  )
  createOnboardingState(
    @CurrentUser() user: { userId: string },
    @Body() data: CreateOnboardingStateDto,
  ) {
    return {
      id: `onboarding-${Date.now()}`,
      user_id: user.userId,
      tenant_id: null,
      ...data,
      started_at: new Date().toISOString(),
      completed_at: null,
      last_updated_at: new Date().toISOString(),
      created_at: new Date().toISOString(),
    };
  }
}
