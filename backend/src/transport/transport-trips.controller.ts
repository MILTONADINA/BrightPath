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
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiOkResponse,
  ApiParam,
} from '@nestjs/swagger';
import { TransportTripsService } from './transport-trips.service';
import {
  AlightingResponseDto,
  BoardingResponseDto,
  CreateTripDto,
  HandoverResolutionResponseDto,
  ListLimitQueryDto,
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
import { TransportIntentCreatedResponse } from './transport-read-response.swagger';

/** Transport trips (portal /transport/trips). */
@ApiTags('Transport')
@ApiBearerAuth('supabase-jwt')
@Controller('transport/trips')
@UseGuards(SupabaseGuard, RolesGuard)
export class TransportTripsController {
  constructor(private readonly service: TransportTripsService) {}

  @Get()
  @Roles(...TRANSPORT_OPERATION_ROLES)
  @ApiOperation({ summary: 'List trips (most recent first)' })
  @ApiOkResponse({ type: [TransportTripDto] })
  list(@Req() req: AuthenticatedRequest, @Query() query: ListLimitQueryDto) {
    return this.service.list(req.user.sub, query.limit ?? 20);
  }

  @Get('today')
  @Roles(...TRANSPORT_OPERATION_ROLES)
  @ApiOperation({ summary: "List today's trips" })
  @ApiOkResponse({ type: [TransportTripDto] })
  today(@Req() req: AuthenticatedRequest, @Query() query: TodayTripsQueryDto) {
    return this.service.today(req.user.sub, query.limit, query.page);
  }

  @Post()
  @Roles(...TRANSPORT_OPERATION_ROLES)
  @ApiOperation({ summary: 'Schedule a trip (idempotent by intent_id)' })
  @TransportIntentCreatedResponse(TransportTripDto)
  create(@Req() req: AuthenticatedRequest, @Body() dto: CreateTripDto) {
    return this.service.create(req.user.sub, dto);
  }

  @Patch(':id')
  @Roles(...TRANSPORT_OPERATION_ROLES)
  @ApiOperation({ summary: 'Update a trip (status/fields)' })
  @ApiOkResponse({ type: TransportTripDto })
  @ApiParam({ name: 'id', format: 'uuid' })
  update(
    @Req() req: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateTripDto,
  ) {
    return this.service.update(req.user.sub, id, dto);
  }

  // ===== BPA-TRANSPORT custody (idempotent; the physical headcount remains) =====
  @Post(':tripId/boardings')
  @Roles(...TRANSPORT_OPERATOR_ROLES)
  @Throttle({ long: { limit: 120, ttl: 60_000 } })
  @ApiOperation({ summary: 'Record boarding against the current trip' })
  @TransportIntentCreatedResponse(BoardingResponseDto)
  @ApiParam({ name: 'tripId', format: 'uuid' })
  board(
    @Req() req: AuthenticatedRequest,
    @Param('tripId', ParseUUIDPipe) tripId: string,
    @Body() dto: RecordBoardingDto,
  ) {
    return this.service.recordBoarding(req.user.sub, tripId, dto);
  }

  @Post(':tripId/alightings')
  @Roles(...TRANSPORT_OPERATOR_ROLES)
  @Throttle({ long: { limit: 120, ttl: 60_000 } })
  @ApiOperation({ summary: 'Record release to a verified recipient' })
  @TransportIntentCreatedResponse(AlightingResponseDto)
  @ApiParam({ name: 'tripId', format: 'uuid' })
  alight(
    @Req() req: AuthenticatedRequest,
    @Param('tripId', ParseUUIDPipe) tripId: string,
    @Body() dto: RecordAlightingDto,
  ) {
    return this.service.recordAlighting(req.user.sub, tripId, dto);
  }

  @Get(':tripId/manifest')
  @Roles(...TRANSPORT_OPERATOR_ROLES)
  @Throttle({ long: { limit: 30, ttl: 60_000 } })
  @ApiOperation({ summary: "The operator's minimum manifest for this trip" })
  @ApiOkResponse({ type: ManifestResponseDto })
  @ApiParam({ name: 'tripId', format: 'uuid' })
  manifest(
    @Req() req: AuthenticatedRequest,
    @Param('tripId', ParseUUIDPipe) tripId: string,
  ) {
    return this.service.getManifest(req.user.sub, tripId);
  }

  @Post(':tripId/handovers/:eventId/resolutions')
  @Roles(...TRANSPORT_OPERATION_ROLES)
  @Throttle({ long: { limit: 20, ttl: 60_000 } })
  @ApiOperation({
    summary: 'Clear an uncertain handover (a named officer, not its recorder)',
  })
  @TransportIntentCreatedResponse(HandoverResolutionResponseDto)
  @ApiParam({ name: 'tripId', format: 'uuid' })
  @ApiParam({ name: 'eventId', format: 'uuid' })
  resolveHandover(
    @Req() req: AuthenticatedRequest,
    @Param('tripId', ParseUUIDPipe) tripId: string,
    @Param('eventId', ParseUUIDPipe) eventId: string,
    @Body() dto: ResolveHandoverDto,
  ) {
    return this.service.resolveHandover(req.user.sub, tripId, eventId, dto);
  }
}
