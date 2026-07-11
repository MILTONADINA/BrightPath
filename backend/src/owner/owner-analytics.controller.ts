import { Controller, Get, Query, UseGuards, Req } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { Request } from 'express';
import { OwnerService } from './owner.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { toValidDate } from '../common/date-query.helper';

@ApiTags('Owner')
@ApiBearerAuth('supabase-jwt')
@Controller('owner')
@UseGuards(SupabaseGuard, RolesGuard)
export class OwnerAnalyticsController {
  constructor(private readonly ownerService: OwnerService) {}

  // ========== ANALYTICS ==========

  @Get('analytics/aggregated-report')
  @ApiOperation({ summary: 'Get aggregated analytics report' })
  @Roles(UserRole.OWNER)
  getAggregatedReport(
    @Query('start') start?: string,
    @Query('end') end?: string,
    @Req() req?: Request,
  ) {
    const tenantId = req?.user?.tenant_id ?? '';
    toValidDate(start, 'start');
    toValidDate(end, 'end');
    const dateRange = start && end ? { start, end } : undefined;
    return this.ownerService.getAggregatedReport(tenantId, dateRange);
  }

  @Get('analytics/school-comparison')
  @ApiOperation({ summary: 'Get school comparison analytics' })
  @Roles(UserRole.OWNER)
  getSchoolComparison(
    @Query('start') start?: string,
    @Query('end') end?: string,
    @Req() req?: Request,
  ) {
    const tenantId = req?.user?.tenant_id ?? '';
    const dateRange = start && end ? { start, end } : undefined;
    return this.ownerService.getSchoolComparison(tenantId, dateRange);
  }

  @Get('shared-resources')
  @ApiOperation({ summary: 'Get shared resources across the network' })
  @Roles(UserRole.OWNER)
  getSharedResources(@Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.ownerService.getSharedResources(tenantId);
  }
}
