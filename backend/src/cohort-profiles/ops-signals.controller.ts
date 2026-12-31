import { requestGrantPrincipalId } from '../common/request-identity';
import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiOkResponse,
  ApiOperation,
  ApiResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { SupabaseGuard } from '../auth/supabase.guard';
import { CohortProfilesAccessService } from './cohort-profiles-access.service';
import { signalInventoryDraft } from './operator-draft.helper';
import { OpsSignalsService } from './ops-signals.service';
import {
  CohortProfilesApproveSignalInventoryDto,
  CohortProfilesJourneyParamDto,
} from './dto/cohort-profiles-signals.dto';
import {
  OpsJourneySignalsView,
  OpsSignalInventoryView,
} from './dto/cohort-profiles-response.dto';

type IdentityRequest = { user?: { sub?: string | null } };

/**
 * Operational signal inventories and the operator signal read (feature 08
 * FR-004, FR-008). Platform scope; support staff never see protected ids.
 */
@ApiTags('Cohort Profiles')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'PROFILE.CAPABILITY.NOT_GRANTED' })
@Controller('ops')
@UseGuards(SupabaseGuard)
export class OpsSignalsController {
  constructor(
    private readonly access: CohortProfilesAccessService,
    private readonly signals: OpsSignalsService,
  ) {}

  @Post('signal-inventories')
  @Throttle({ long: { limit: 20, ttl: 60_000 } })
  @ApiOperation({
    summary:
      'Approve one operational signal inventory (idempotent by intent_id)',
  })
  @ApiResponse({
    status: 201,
    type: OpsSignalInventoryView,
    description: 'Approved or replayed',
  })
  @ApiResponse({
    status: 409,
    description: 'PROFILE.INTENT.CONFLICT or OPS.SIGNAL.INVENTORY_EXISTS',
  })
  @ApiResponse({
    status: 422,
    description:
      'OPS.SIGNAL.FIELD_UNAPPROVED or OPS.SIGNAL.CARDINALITY_UNBOUNDED',
  })
  async approve(
    @Req() req: IdentityRequest,
    @Body() dto: CohortProfilesApproveSignalInventoryDto,
  ) {
    const actorId = requestGrantPrincipalId(req);
    await this.access.requireApproval(
      actorId,
      'ops.signal_inventory.approve',
      signalInventoryDraft(dto),
      req,
    );
    return this.signals.approveInventory(actorId, dto);
  }

  @Get('signals/:journey')
  @ApiOperation({
    summary: 'Redacted signal state, outcome and drop counts for one journey',
  })
  @ApiOkResponse({
    type: OpsJourneySignalsView,
    description: 'UNKNOWN or MISSING states are alerting, never healthy',
  })
  @ApiResponse({ status: 404, description: 'OPS.SIGNAL.JOURNEY_NOT_FOUND' })
  async read(
    @Req() req: IdentityRequest,
    @Param() params: CohortProfilesJourneyParamDto,
  ) {
    await this.access.requirePlatform(
      requestGrantPrincipalId(req),
      'ops.signal.read',
    );
    return this.signals.readJourney(params.journey);
  }
}
