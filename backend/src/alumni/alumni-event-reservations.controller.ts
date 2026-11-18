import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiConflictResponse,
  ApiForbiddenResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
  ApiUnprocessableEntityResponse,
  ApiResponse,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { SupabaseGuard } from '../auth/supabase.guard';
import type { RoleScopedRequest } from '../auth/roles.guard';
import {
  AlumniEventCapabilityGuard,
  RequiresAlumniEventCapability,
} from './alumni-event-capability.guard';
import { alumniEventContext } from './alumni-event-model.helper';
import { AlumniEventModelService } from './alumni-event-model.service';
import {
  cancelGuest,
  cancelReservation,
  listEventReservations,
  listReservationTransitions,
  requestReservation,
} from './alumni-reservation-transition.helper';
import {
  AlumniEventIntentDto,
  AlumniEventModelPageQueryDto,
  AlumniEventReservationCreateDto,
} from './dto/alumni-event-model.dto';
import {
  AlumniEventModelReservationPageResponseDto,
  AlumniEventModelTransitionListResponseDto,
  AlumniEventModelTransitionResponseDto,
} from './dto/alumni-event-model-response.dto';

/**
 * BPB-ALUMNI-EVENT-MODEL FR-007, FR-008, FR-010: reservations. The alumnus
 * self-service path needs a principal-to-alumnus relationship that does not
 * exist yet, so only an operator holding `alumni.event.reserve` may act.
 */
@ApiTags('Alumni Events')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Capability not granted' })
@Controller('alumni')
@UseGuards(SupabaseGuard, AlumniEventCapabilityGuard)
export class AlumniEventReservationsController {
  constructor(private readonly model: AlumniEventModelService) {}

  @Post('events/:id/reservations')
  @HttpCode(HttpStatus.CREATED)
  @Throttle({ medium: { limit: 30, ttl: 10000 } })
  @RequiresAlumniEventCapability('alumni.event.reserve')
  @ApiOperation({ summary: 'Request a place (and individual guests); a replay returns the original receipt' })
  @ApiConflictResponse({ description: 'Duplicate active reservation or reused intent' })
  @ApiUnprocessableEntityResponse({ description: 'Audience, window, capacity, policy or guest refusal' })
  @ApiResponse({ status: 201, description: 'Created' })
  request(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: AlumniEventReservationCreateDto,
    @Req() req: RoleScopedRequest,
  ) {
    return requestReservation(this.model.deps, alumniEventContext(req), id, body);
  }

  @Post('reservations/:id/cancel')
  @HttpCode(HttpStatus.OK)
  @RequiresAlumniEventCapability('alumni.event.reserve', 'alumni.event.operate')
  @ApiOperation({ summary: 'Cancel by appending a transition (history kept)' })
  @ApiOkResponse({ type: AlumniEventModelTransitionResponseDto })
  cancel(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: AlumniEventIntentDto,
    @Req() req: RoleScopedRequest,
  ): Promise<AlumniEventModelTransitionResponseDto> {
    return cancelReservation(this.model.deps, alumniEventContext(req), id, body.intent_id);
  }

  @Post('reservations/:id/guests/:guestId/cancel')
  @HttpCode(HttpStatus.OK)
  @RequiresAlumniEventCapability('alumni.event.reserve', 'alumni.event.operate')
  @ApiOperation({ summary: 'Cancel one guest; releases exactly one capacity unit' })
  @ApiOkResponse({ type: AlumniEventModelTransitionResponseDto })
  cancelGuest(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('guestId', ParseUUIDPipe) guestId: string,
    @Body() body: AlumniEventIntentDto,
    @Req() req: RoleScopedRequest,
  ): Promise<AlumniEventModelTransitionResponseDto> {
    return cancelGuest(this.model.deps, alumniEventContext(req), id, guestId, body.intent_id);
  }

  @Get('events/:id/reservations')
  @RequiresAlumniEventCapability('alumni.event.operate')
  @ApiOperation({ summary: 'Keyset page of reservations with individual guests (limit <= 100)' })
  @ApiOkResponse({ type: AlumniEventModelReservationPageResponseDto })
  list(
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: AlumniEventModelPageQueryDto,
    @Req() req: RoleScopedRequest,
  ): Promise<AlumniEventModelReservationPageResponseDto> {
    return listEventReservations(this.model.deps, alumniEventContext(req), id, query);
  }

  @Get('reservations/:id/transitions')
  @RequiresAlumniEventCapability('alumni.event.reserve', 'alumni.event.operate')
  @ApiOperation({ summary: 'Append-only transition history of one reservation' })
  @ApiOkResponse({ type: AlumniEventModelTransitionListResponseDto })
  transitions(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: RoleScopedRequest,
  ): Promise<AlumniEventModelTransitionListResponseDto> {
    return listReservationTransitions(this.model.deps, alumniEventContext(req), id);
  }
}
