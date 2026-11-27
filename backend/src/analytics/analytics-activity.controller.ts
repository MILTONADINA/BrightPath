import { Controller, Get, Query, Req, UseGuards } from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiResponse,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { ActivityFeedPage, ActivityFeedService } from './activity-feed.service';
import { ActivityFeedQueryDto } from './dto/activity-feed-query.dto';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RoleScopedRequest, RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { assertTenantWideOrganizationScope } from '../common/organization-scope.helper';
import { requireTenantId } from '../common/require-tenant-id';

@ApiTags('Analytics')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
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
    @Query() query: ActivityFeedQueryDto,
    @Req() req: RoleScopedRequest,
  ): Promise<ActivityFeedPage> {
    assertTenantWideOrganizationScope(
      req.organizationScope,
      'Tenant-wide authority is required for the audit activity feed',
    );
    return this.activityFeedService.getTenantFeed(
      requireTenantId(req.user.tenant_id),
      query.limit ?? 20,
      query.offset ?? 0,
      query.search,
      query.category,
    );
  }
}
