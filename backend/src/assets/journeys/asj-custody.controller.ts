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
import { AssetJourneyHandoverService } from './asj-handover.service';
import { AssetJourneyTransitionsService } from './asj-transitions.service';
import {
  AssetJourneyAcknowledgementDto,
  AssetJourneyHandoverDto,
  AssetJourneyReservationDto,
  AssetJourneyTransitionDto,
} from './dto/asj-custody.dto';
import {
  AssetJourneyHandoverAckRowDto,
  AssetJourneyHandoverRowDto,
  AssetJourneyReservationRowDto,
  AssetJourneyTransitionRowDto,
} from './dto/asj-custody-response.dto';

type AuthedRequest = { user: { sub: string } };

/** Feature 58 assignment and handover (FR-003, FR-004, US-58.2). */
@ApiTags('Asset journeys')
@ApiBearerAuth('supabase-jwt')
@Controller('assets')
@UseGuards(SupabaseGuard, AssetJourneyAdmissionGuard)
export class AssetJourneyCustodyController {
  constructor(
    private readonly handovers: AssetJourneyHandoverService,
    private readonly transitions: AssetJourneyTransitionsService,
  ) {}

  @Post('handovers')
  @AssetJourneyMutation('asset.handover.create')
  @ApiOperation({ summary: 'Create (or replay) a handover for a reservation' })
  @ApiResponse({
    status: 201,
    type: AssetJourneyHandoverRowDto,
    description: 'Handover awaiting acknowledgement',
  })
  handover(
    @Body() dto: AssetJourneyHandoverDto,
    @Request() req: AuthedRequest,
  ) {
    return this.handovers.createHandover(req.user.sub, dto);
  }

  @Post('handovers/:id/acknowledgement')
  @AssetJourneyMutation('asset.handover.acknowledge')
  @ApiOperation({ summary: 'Recipient acknowledgement of a handover' })
  @ApiParam({ name: 'id', format: 'uuid', description: 'Handover id' })
  @ApiResponse({
    status: 201,
    type: AssetJourneyHandoverAckRowDto,
    description: 'Acknowledged (or replayed)',
  })
  @ApiResponse({ status: 403, description: 'Not the named recipient' })
  @ApiResponse({ status: 410, description: 'ASSET.HANDOVER.EXPIRED' })
  acknowledge(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AssetJourneyAcknowledgementDto,
    @Request() req: AuthedRequest,
  ) {
    return this.handovers.acknowledge(req.user.sub, id, dto);
  }

  @Post(':id/reservations')
  @AssetJourneyMutation('asset.reservation.create')
  @ApiOperation({ summary: 'Reserve an asset at a base custody version' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({
    status: 201,
    type: AssetJourneyReservationRowDto,
    description: 'Reservation created or replayed',
  })
  reserve(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AssetJourneyReservationDto,
    @Request() req: AuthedRequest,
  ) {
    return this.handovers.reserve(req.user.sub, id, dto);
  }

  @Post(':id/assignment-transitions')
  @AssetJourneyMutation('asset.assignment.transition')
  @ApiOperation({ summary: 'Revoke, report lost, return or reassign an asset' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({
    status: 201,
    type: AssetJourneyTransitionRowDto,
    description: 'APPLIED, PENDING or CONFLICT transition appended',
  })
  transition(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AssetJourneyTransitionDto,
    @Request() req: AuthedRequest,
  ) {
    return this.transitions.transition(req.user.sub, id, dto);
  }
}
