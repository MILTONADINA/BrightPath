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
import {
  SchoolCapability,
  SchoolCapabilityGuard,
  type SchoolCapabilityRequest,
} from '../auth/role-grants/school-capability.guard';
import {
  requestGrantPrincipalId,
  requestRoleScope,
  requestTenantId,
} from '../common/request-identity';
import { TENANT_ISOLATION_READ_THROTTLE } from '../common/tenant-isolation-throttle';
import { reportViewCapabilitiesFromGrants } from '../common/capabilities/tenant-isolation.capabilities';
import { ReportProjectionService } from './report-projection.service';
import {
  TenantIsolationReportParamsDto,
  TenantIsolationReportQueryDto,
  TenantIsolationReportResponseDto,
} from './dto/tenant-isolation-report.dto';

/**
 * Feature 37 FR-011 / FR-012 (BP-REPORT-VIEW-001). Admitted only by a CURRENT
 * role grant holding BP-REPORT-VIEW-001 (OWNER-GRANT-001; no user_roles label
 * is read). The grant confers report.view.<projection> and the projection is
 * predicated on the session tenant and the GRANTED leaf schools only
 * (guard-attached scope) inside the source query.
 */
@ApiTags('Reports')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden (no scope detail)' })
@Controller('reports')
@UseGuards(SupabaseGuard, SchoolCapabilityGuard)
@SchoolCapability('BP-REPORT-VIEW-001')
export class ReportProjectionController {
  constructor(private readonly reports: ReportProjectionService) {}

  @Get(':projection')
  @Throttle(TENANT_ISOLATION_READ_THROTTLE)
  @ApiOperation({
    summary:
      'View one authorized, bounded report projection with its consistency label, cohort and as-of',
  })
  @ApiOkResponse({ type: TenantIsolationReportResponseDto })
  @ApiBadRequestResponse({
    description: 'Invalid projection name or PAGE.CURSOR.INVALID',
  })
  @ApiNotFoundResponse({
    description:
      'Unknown, unversioned or unauthorized projection (indistinguishable)',
  })
  view(
    @Param() params: TenantIsolationReportParamsDto,
    @Query() query: TenantIsolationReportQueryDto,
    @Req() req: SchoolCapabilityRequest,
  ) {
    return this.reports.view(
      {
        principalId: requestGrantPrincipalId(req),
        tenantId: requestTenantId(req),
        organizationIds: requestRoleScope(req).organizationIds,
        capabilities: reportViewCapabilitiesFromGrants(
          req.schoolCapabilityGrants,
          params.projection,
        ),
        resourceAuthorities: [],
      },
      params.projection,
      query,
    );
  }
}
