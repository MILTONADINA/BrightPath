import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiResponse,
} from '@nestjs/swagger';
import { ActivityFeedItem, ActivityFeedService } from './activity-feed.service';
import { ActivityFeedQueryDto } from './dto/activity-feed-query.dto';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { CurrentUser } from '../auth/current-user.decorator';

@ApiTags('Analytics')
@ApiBearerAuth('supabase-jwt')
@Controller('analytics')
@UseGuards(SupabaseGuard, RolesGuard)
export class AnalyticsActivityController {
  constructor(private readonly activityFeedService: ActivityFeedService) {}

  @Get('activity-feed')
  @ApiOperation({
    summary: 'Get the tenant-wide audit-style activity feed',
  })
  @ApiResponse({ status: 200, description: 'List of activity-feed items' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  // Tenant-wide audit feed surfaces raw before/after `changes` blobs (PII /
  // financial / security mutations across the whole tenant). Restricted to
  // school leadership only. Teachers get their own actions via the separate
  // teacher-scoped GET /teacher/activity-feed endpoint.
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.SCHOOL_ADMIN)
  async getActivityFeed(
    @CurrentUser() user: { userId: string },
    @Query() query: ActivityFeedQueryDto,
  ): Promise<ActivityFeedItem[]> {
    return this.activityFeedService.getTenantFeed(
      user.userId,
      query.limit ?? 20,
      query.offset ?? 0,
    );
  }
}
