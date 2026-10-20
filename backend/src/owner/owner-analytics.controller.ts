import { Controller, Get, Query, UseGuards, Req } from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { OwnerService } from './owner.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { toValidDate } from '../common/date-query.helper';
import { OwnerAggregatedReportResponse } from './owner-money.swagger';
import { requireTenantId } from '../common/require-tenant-id';

@ApiTags('Owner')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('owner')
@UseGuards(SupabaseGuard, RolesGuard)
export class OwnerAnalyticsController {
  constructor(private readonly ownerService: OwnerService) {}

  // ========== ANALYTICS ==========

  @Get('analytics/aggregated-report')
  @OwnerAggregatedReportResponse()
  @Roles(UserRole.OWNER, UserRole.ORG_ADMIN)
  getAggregatedReport(
    @Query('start') start?: string,
    @Query('end') end?: string,
    @Req() req?: RoleScopedRequest,
  ) {
    const tenantId = requireTenantId(req?.user?.tenant_id);
    toValidDate(start, 'start');
    toValidDate(end, 'end');
    const dateRange = start && end ? { start, end } : undefined;
    return this.ownerService.getAggregatedReport(
      tenantId,
      dateRange,
      req?.user?.sub,
    );
  }

  @Get('analytics/school-comparison')
  @ApiOperation({ summary: 'Get school comparison analytics' })
  @Roles(UserRole.OWNER, UserRole.ORG_ADMIN)
  getSchoolComparison(
    @Query('start') start?: string,
    @Query('end') end?: string,
    @Req() req?: RoleScopedRequest,
  ) {
    const tenantId = requireTenantId(req?.user?.tenant_id);
    const dateRange = start && end ? { start, end } : undefined;
    return this.ownerService.getSchoolComparison(
      tenantId,
      dateRange,
      req?.user?.sub,
    );
  }

  @Get('shared-resources')
  @ApiOperation({ summary: 'Get shared resources across the network' })
  @Roles(UserRole.OWNER)
  getSharedResources(@Req() req: RoleScopedRequest) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.ownerService.getSharedResources(tenantId);
  }
}
