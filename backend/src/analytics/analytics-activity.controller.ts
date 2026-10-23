import { Controller, Get, Query, Req, UseGuards } from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiResponse,
} from '@nestjs/swagger';
import { ActivityFeedPage, ActivityFeedService } from './activity-feed.service';
import { ActivityFeedPageDto } from './dto/analytics-page-response.dto';
import { ActivityFeedQueryDto } from './dto/activity-feed-query.dto';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RoleScopedRequest, RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { requireTenantId } from '../common/require-tenant-id.helper';
import { assertTenantWideOrganizationScope } from '../common/organization-scope.helper';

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
  @ApiResponse({
    status: 200,
    description:
      'Keyset page {data, meta}; pass meta.nextCursor back as `after`',
    type: ActivityFeedPageDto,
  })
  @ApiResponse({
    status: 400,
    description: 'Invalid limit, search, category or cursor',
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Role or tenant not permitted' })
  // Tenant-wide audit feed surfaces raw before/after `changes` blobs (PII /
  // financial / security mutations across the whole tenant). Restricted to
  // school leadership only. Teachers get their own actions via the separate
  // teacher-scoped GET /teacher/activity-feed endpoint.
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.SCHOOL_ADMIN)
  async getActivityFeed(
    @Query() query: ActivityFeedQueryDto,
    @Req() req: RoleScopedRequest,
  ): Promise<ActivityFeedPage> {
    assertTenantWideOrganizationScope(
      req.organizationScope,
      'Tenant-wide authority is required for the audit activity feed',
    );
    return this.activityFeedService.getTenantFeed(
      requireTenantId(req.user.tenant_id),
      { limit: query.limit, after: query.after },
      query.search,
      query.category,
    );
  }
}
