import {
  Body,
  Controller,
  Param,
  ParseUUIDPipe,
  Post,
  Request,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { AssetJourneyAdmissionGuard } from './asj-admission.guard';
import { AssetJourneyMutation } from './asj-decorators';
import { AssetJourneyMaintenanceService } from './asj-maintenance.service';
import {
  AssetJourneyAcceptanceDto,
  AssetJourneyFaultDto,
  AssetJourneyWorkOrderDto,
} from './dto/asj-maintenance.dto';
import {
  AssetJourneyAcceptanceRowDto,
  AssetJourneyFaultReportDto,
  AssetJourneyWorkOrderRowDto,
} from './dto/asj-maintenance-response.dto';

type AuthedRequest = { user: { sub: string } };

/** Feature 58 maintenance chain (FR-005, FR-006, US-58.3). */
@ApiTags('Asset journeys')
@ApiBearerAuth('supabase-jwt')
@Controller('maintenance')
@UseGuards(SupabaseGuard, AssetJourneyAdmissionGuard)
export class AssetJourneyMaintenanceController {
  constructor(private readonly maintenance: AssetJourneyMaintenanceService) {}

  @Post('faults')
  @AssetJourneyMutation('maintenance.fault.report')
  @ApiOperation({ summary: 'Report a fault; the asset goes out of service' })
  @ApiResponse({
    status: 201,
    type: AssetJourneyFaultReportDto,
    description: 'Fault recorded (idempotent: a replay answers the same body)',
  })
  reportFault(
    @Body() dto: AssetJourneyFaultDto,
    @Request() req: AuthedRequest,
  ) {
    return this.maintenance.reportFault(req.user.sub, dto);
  }

  @Post('work-orders')
  @AssetJourneyMutation('maintenance.workorder.issue')
  @ApiOperation({ summary: 'Issue a work order with parts, cost and evidence' })
  @ApiResponse({
    status: 201,
    type: AssetJourneyWorkOrderRowDto,
    description: 'Work order issued',
  })
  @ApiResponse({ status: 403, description: 'Not authorized to issue' })
  issue(@Body() dto: AssetJourneyWorkOrderDto, @Request() req: AuthedRequest) {
    return this.maintenance.issueWorkOrder(req.user.sub, dto);
  }

  @Post('work-orders/:id/acceptance')
  @AssetJourneyMutation('maintenance.acceptance.record')
  @ApiOperation({
    summary: 'Independent acceptance; returns the asset to service',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({
    status: 201,
    type: AssetJourneyAcceptanceRowDto,
    description: 'Acceptance recorded',
  })
  @ApiResponse({
    status: 403,
    description: 'Performer cannot be the inspector',
  })
  @ApiResponse({
    status: 422,
    description: 'ASSET.MAINTENANCE.ACCEPTANCE_MISSING',
  })
  accept(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AssetJourneyAcceptanceDto,
    @Request() req: AuthedRequest,
  ) {
    return this.maintenance.accept(req.user.sub, id, dto);
  }
}
