import { Controller, Get, Query, Req, UseGuards } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { RolesGuard } from '../auth/roles.guard';
import { SkipRoles } from '../auth/skip-roles.decorator';
import { SupabaseGuard } from '../auth/supabase.guard';
import { authorityActorOf } from '../common/capabilities/institution-model-authority.capabilities';
import { OrganizationNetworkReportsService } from './organization-network-reports.service';
import {
  InstitutionModelNetworkReportPageDto,
  InstitutionModelOptionalLeafPageQueryDto,
} from './dto/organization-authority.dto';

/**
 * FR-009 group network reports. Role labels (including a group-root admin
 * row) authorize nothing here; only exact-leaf grants for the report
 * operation select rows, and the grant table is deny-by-default.
 */
@ApiTags('Organization authority')
@Controller('organization/network')
@UseGuards(SupabaseGuard, RolesGuard)
@SkipRoles()
export class OrganizationNetworkReportsController {
  constructor(private readonly reports: OrganizationNetworkReportsService) {}

  @Get('reports')
  @ApiOperation({
    summary:
      'Network report over explicitly authorized leaves only; Decimal totals per currency, never summed across currencies (keyset, limit <= 100)',
  })
  @ApiOkResponse({ type: InstitutionModelNetworkReportPageDto })
  report(
    @Req() req: AuthenticatedRequest,
    @Query() query: InstitutionModelOptionalLeafPageQueryDto,
  ) {
    return this.reports.report(authorityActorOf(req), query);
  }
}
