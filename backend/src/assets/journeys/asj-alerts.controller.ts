import { Controller, Get, Query, Request, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { ProjectedResponse } from '../../common/validation/response-projection';
import { AssetJourneyAdmissionGuard } from './asj-admission.guard';
import { AssetJourneyRead } from './asj-decorators';
import { AssetJourneyAlertsService } from './asj-alerts.service';
import {
  AssetJourneyAlertsPageDto,
  AssetJourneyAlertsQueryDto,
} from './dto/asj-alerts.dto';

/** FR-016 advisory stock and expiry alerts for the school administrator. */
@ApiTags('Asset journeys')
@ApiBearerAuth('supabase-jwt')
@Controller('assets')
@UseGuards(SupabaseGuard, AssetJourneyAdmissionGuard)
export class AssetJourneyAlertsController {
  constructor(private readonly alerts: AssetJourneyAlertsService) {}

  @Get('stores/alerts')
  @AssetJourneyRead('asset.alert.list')
  @ApiOperation({
    summary:
      'Low-stock and 30-day expiry alerts (advisory, no ordering effect)',
  })
  @ProjectedResponse(AssetJourneyAlertsPageDto, {
    description: 'Paginated advisory low-stock and expiry alerts',
  })
  @ApiResponse({
    status: 403,
    description: 'Caller is not a school administrator',
  })
  list(
    @Query() query: AssetJourneyAlertsQueryDto,
    @Request() req: { user: { sub: string; tenant_id?: string | null } },
  ) {
    return this.alerts.list(
      req.user.sub,
      query.organizationId,
      req.user.tenant_id,
      query.cursor,
      query.limit,
    );
  }
}
