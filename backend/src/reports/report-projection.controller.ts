import { Controller, Get, Param, Query, Req, UseGuards } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { requireActorId } from '../common/require-actor-id';
import { TENANT_ISOLATION_READ_THROTTLE } from '../common/tenant-isolation-throttle';
import { grantedTenantIsolationCapabilities } from '../common/capabilities/tenant-isolation.capabilities';
import { ReportProjectionService } from './report-projection.service';
import {
  TenantIsolationReportParamsDto,
  TenantIsolationReportQueryDto,
  TenantIsolationReportResponseDto,
} from './dto/tenant-isolation-report.dto';

/**
 * Feature 37 FR-011 / FR-012 (BP-REPORT-VIEW-001). Route roles are only the
 * outer gate; the projection also needs its report.view.<projection>
 * capability (deny-by-default, OWNER-GRANT-001) and is predicated on the
 * caller's tenant and leaf organizations inside the source query.
 */
@ApiTags('Reports')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden (no scope detail)' })
@Controller('reports')
@UseGuards(SupabaseGuard, RolesGuard)
export class ReportProjectionController {
  constructor(private readonly reports: ReportProjectionService) {}

  @Get(':projection')
  @Throttle(TENANT_ISOLATION_READ_THROTTLE)
  @Roles(UserRole.ADMIN, UserRole.SCHOOL_ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({
    summary:
      'View one authorized, bounded report projection with its consistency label, cohort and as-of',
  })
  @ApiOkResponse({ type: TenantIsolationReportResponseDto })
  @ApiBadRequestResponse({ description: 'Invalid projection name or PAGE.CURSOR.INVALID' })
  @ApiNotFoundResponse({
    description: 'Unknown, unversioned or unauthorized projection (indistinguishable)',
  })
  view(
    @Param() params: TenantIsolationReportParamsDto,
    @Query() query: TenantIsolationReportQueryDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.reports.view(
      {
        principalId: requireActorId(req.user?.sub),
        tenantId: req.user?.tenant_id ?? null,
        organizationIds: req.organizationScope?.organizationIds ?? [],
        capabilities: grantedTenantIsolationCapabilities(),
        resourceAuthorities: [],
      },
      params.projection,
      query,
    );
  }
}
