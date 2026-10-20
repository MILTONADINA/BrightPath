import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiOperation, ApiOkResponse, ApiParam } from '@nestjs/swagger';
import { TransportTripsService } from './transport-trips.service';
import {
  CreateTripDto,
  ListTripsQueryDto,
  ManifestResponseDto,
  RecordAlightingDto,
  RecordBoardingDto,
  ResolveHandoverDto,
  TodayTripsQueryDto,
  TransportTripDto,
  UpdateTripDto,
} from './dto/transport-trips.dto';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { Throttle } from '@nestjs/throttler';
import { TRANSPORT_OPERATION_ROLES } from './transport-read-organization-scope.helper';
import { TRANSPORT_OPERATOR_ROLES } from './transport.helper';
import {
  TransportTripResponse,
  TransportTripsErrors,
  TransportManifestLimitResponse,
} from './transport-write-response.swagger';
import { requireActorId } from '../common/require-actor-id';
import { TransportUnavailableResponse } from './transport-conflict-response.swagger';

const actorOf = (req: AuthenticatedRequest) => requireActorId(req.user?.sub);
/** Transport trips (portal /transport/trips). */
@TransportTripsErrors()
@Controller('transport/trips')
@UseGuards(SupabaseGuard, RolesGuard)
export class TransportTripsController {
  constructor(private readonly service: TransportTripsService) {}

  @Get()
  @Roles(...TRANSPORT_OPERATION_ROLES)
  @ApiOperation({
    summary:
      'List trips (most recent first, paged: page 2.. until a short page)',
  })
  @ApiOkResponse({ type: [TransportTripDto] })
  list(@Req() req: AuthenticatedRequest, @Query() query: ListTripsQueryDto) {
    return this.service.list(actorOf(req), query.limit ?? 20, query.page);
  }

  @Get('today')
  @Roles(...TRANSPORT_OPERATION_ROLES)
  @ApiOperation({ summary: "List today's trips" })
  @ApiOkResponse({ type: [TransportTripDto] })
  today(@Req() req: AuthenticatedRequest, @Query() query: TodayTripsQueryDto) {
    return this.service.today(actorOf(req), query.limit, query.page);
  }

  @Post()
  @Roles(...TRANSPORT_OPERATION_ROLES)
  @ApiOperation({ summary: 'Schedule a trip (idempotent by intent_id)' })
  @TransportTripResponse('create')
  create(@Req() req: AuthenticatedRequest, @Body() dto: CreateTripDto) {
    return this.service.create(actorOf(req), dto);
  }

  @Patch(':id')
  @Roles(...TRANSPORT_OPERATION_ROLES)
  @ApiOperation({ summary: 'Update a trip (status/fields)' })
  @TransportTripResponse('update')
  @ApiParam({ name: 'id', format: 'uuid' })
  update(
    @Req() req: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateTripDto,
  ) {
    return this.service.update(actorOf(req), id, dto);
  }

  // ===== BPA-TRANSPORT custody (idempotent; the physical headcount remains) =====
  @Post(':tripId/boardings')
  @Roles(...TRANSPORT_OPERATOR_ROLES)
  @Throttle({ long: { limit: 120, ttl: 60_000 } })
  @ApiOperation({ summary: 'Record boarding against the current trip' })
  @TransportTripResponse('board')
  @ApiParam({ name: 'tripId', format: 'uuid' })
  board(
    @Req() req: AuthenticatedRequest,
    @Param('tripId', ParseUUIDPipe) tripId: string,
    @Body() dto: RecordBoardingDto,
  ) {
    return this.service.recordBoarding(actorOf(req), tripId, dto);
  }

  @Post(':tripId/alightings')
  @Roles(...TRANSPORT_OPERATOR_ROLES)
  @Throttle({ long: { limit: 120, ttl: 60_000 } })
  @ApiOperation({ summary: 'Record release to a verified recipient' })
  @TransportTripResponse('alight')
  @ApiParam({ name: 'tripId', format: 'uuid' })
  alight(
    @Req() req: AuthenticatedRequest,
    @Param('tripId', ParseUUIDPipe) tripId: string,
    @Body() dto: RecordAlightingDto,
  ) {
    return this.service.recordAlighting(actorOf(req), tripId, dto);
  }

  @Get(':tripId/manifest')
  @Roles(...TRANSPORT_OPERATOR_ROLES)
  @Throttle({ long: { limit: 30, ttl: 60_000 } })
  @ApiOperation({ summary: "The operator's minimum manifest for this trip" })
  @TransportManifestLimitResponse()
  @ApiOkResponse({ type: ManifestResponseDto })
  @TransportUnavailableResponse()
  @ApiParam({ name: 'tripId', format: 'uuid' })
  manifest(
    @Req() req: AuthenticatedRequest,
    @Param('tripId', ParseUUIDPipe) tripId: string,
  ) {
    return this.service.getManifest(actorOf(req), tripId);
  }

  @Post(':tripId/handovers/:eventId/resolutions')
  @Roles(...TRANSPORT_OPERATION_ROLES)
  @Throttle({ long: { limit: 20, ttl: 60_000 } })
  @ApiOperation({
    summary: 'Clear an uncertain handover (a named officer, not its recorder)',
  })
  @TransportTripResponse('resolve')
  @ApiParam({ name: 'tripId', format: 'uuid' })
  @ApiParam({ name: 'eventId', format: 'uuid' })
  resolveHandover(
    @Req() req: AuthenticatedRequest,
    @Param('tripId', ParseUUIDPipe) tripId: string,
    @Param('eventId', ParseUUIDPipe) eventId: string,
    @Body() dto: ResolveHandoverDto,
  ) {
    return this.service.resolveHandover(actorOf(req), tripId, eventId, dto);
  }
}
