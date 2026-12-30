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
import { AlumniEventModelService } from './alumni-event-model.service';
import * as routes from './alumni-event-reservations-routes.helper';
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
import * as docs from './alumni-event-reservations.swagger';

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
  @ApiOperation(docs.REQUEST_OPERATION)
  @ApiConflictResponse(docs.REQUEST_CONFLICT)
  @ApiUnprocessableEntityResponse(docs.REQUEST_UNPROCESSABLE)
  @ApiResponse(docs.REQUEST_RESPONSE)
  request(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: AlumniEventReservationCreateDto,
    @Req() req: RoleScopedRequest,
  ) {
    return routes.requestReservationRoute(this.model.deps, id, body, req);
  }

  @Post('reservations/:id/cancel')
  @HttpCode(HttpStatus.OK)
  @RequiresAlumniEventCapability('alumni.event.reserve', 'alumni.event.operate')
  @ApiOperation(docs.CANCEL_OPERATION)
  @ApiOkResponse({ type: AlumniEventModelTransitionResponseDto })
  cancel(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: AlumniEventIntentDto,
    @Req() req: RoleScopedRequest,
  ): Promise<AlumniEventModelTransitionResponseDto> {
    return routes.cancelReservationRoute(this.model.deps, id, body, req);
  }

  @Post('reservations/:id/guests/:guestId/cancel')
  @HttpCode(HttpStatus.OK)
  @RequiresAlumniEventCapability('alumni.event.reserve', 'alumni.event.operate')
  @ApiOperation(docs.CANCEL_GUEST_OPERATION)
  @ApiOkResponse({ type: AlumniEventModelTransitionResponseDto })
  cancelGuest(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('guestId', ParseUUIDPipe) guestId: string,
    @Body() body: AlumniEventIntentDto,
    @Req() req: RoleScopedRequest,
  ): Promise<AlumniEventModelTransitionResponseDto> {
    return routes.cancelGuestRoute(this.model.deps, id, guestId, body, req);
  }

  @Get('events/:id/reservations')
  @RequiresAlumniEventCapability('alumni.event.operate')
  @ApiOperation(docs.LIST_OPERATION)
  @ApiOkResponse({ type: AlumniEventModelReservationPageResponseDto })
  list(
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: AlumniEventModelPageQueryDto,
    @Req() req: RoleScopedRequest,
  ): Promise<AlumniEventModelReservationPageResponseDto> {
    return routes.listReservationsRoute(this.model.deps, id, query, req);
  }

  @Get('reservations/:id/transitions')
  @RequiresAlumniEventCapability('alumni.event.reserve', 'alumni.event.operate')
  @ApiOperation(docs.TRANSITIONS_OPERATION)
  @ApiOkResponse({ type: AlumniEventModelTransitionListResponseDto })
  transitions(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: RoleScopedRequest,
  ): Promise<AlumniEventModelTransitionListResponseDto> {
    return routes.listTransitionsRoute(this.model.deps, id, req);
  }
}
