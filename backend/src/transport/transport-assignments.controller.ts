import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Query,
  UseGuards,
  Req,
  ParseUUIDPipe,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiParam,
  ApiOkResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { TransportBearerAuth } from './transport-tenant-controller.swagger';
import { Request } from 'express';
import { Throttle } from '@nestjs/throttler';
import { TransportService } from './transport.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { AssignDriverToVehicleDto } from './dto/transport.dto';
import {
  EscalateIncidentDto,
  EscalationResponseDto,
  IncidentListQueryDto,
  IncidentListResponseDto,
  RecordIncidentDto,
  RecordIncidentResponseDto,
} from './dto/transport-trips.dto';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { TransportIncidentsService } from './transport-incidents.service';
import { TRANSPORT_OPERATION_ROLES } from './transport-read-organization-scope.helper';
import { TRANSPORT_OPERATOR_ROLES } from './transport.helper';
import { requireTenantId } from '../common/require-tenant-id';
import { requireActorId } from '../common/require-actor-id';
import { TransportIntentCreatedResponse } from './transport-read-response.swagger';
import {
  TransportNotFoundResponse,
  TransportValidationResponse,
} from './transport-client-error-response.swagger';
import { TransportDriverAssignmentResponse } from './transport-write-response.swagger';
import {
  TransportConflictResponse,
  TransportForbiddenResponse,
  TransportUnavailableResponse,
} from './transport-conflict-response.swagger';
@ApiTags('Transport')
@TransportBearerAuth()
@Controller('transport')
@UseGuards(SupabaseGuard, RolesGuard)
export class TransportAssignmentsController {
  constructor(
    private readonly transportService: TransportService,
    private readonly incidents: TransportIncidentsService,
  ) {}

  @Post('drivers/:driverId/assign-vehicle')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Assign a driver to a vehicle' })
  @ApiParam({ name: 'driverId', type: 'string', format: 'uuid' })
  @TransportDriverAssignmentResponse(201, 'Driver assigned to vehicle')
  @TransportConflictResponse('concurrentWrite')
  assignDriverToVehicle(
    @Param('driverId', ParseUUIDPipe) driverId: string,
    @Body() data: AssignDriverToVehicleDto,
    @Req() req: Request,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.transportService.assignDriverToVehicle(
      { driverId, vehicleId: data.vehicleId, tenantId },
      requireActorId(req.user?.sub),
    );
  }

  @Post('driver-assignments/:id/end')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'End a driver-vehicle assignment' })
  @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
  @TransportDriverAssignmentResponse(200, 'Assignment ended')
  endDriverAssignment(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: Request,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.transportService.endDriverAssignment(
      id,
      tenantId,
      requireActorId(req.user?.sub),
    );
  }

  // ===== BPA-TRANSPORT incidents: a report, never a finding; no outbound call =====
  @Post('incidents')
  @Roles(...TRANSPORT_OPERATOR_ROLES)
  @Throttle({ long: { limit: 10, ttl: 60_000 } })
  @ApiOperation({ summary: 'Record a transport incident report' })
  @TransportIntentCreatedResponse(RecordIncidentResponseDto)
  @TransportValidationResponse()
  @ApiForbiddenResponse({
    description: 'Transport role or school access required',
  })
  @TransportNotFoundResponse('Learner')
  recordIncident(
    @Req() req: AuthenticatedRequest,
    @Body() dto: RecordIncidentDto,
  ) {
    return this.incidents.record(requireActorId(req.user?.sub), dto);
  }

  @Get('incidents')
  @Roles(...TRANSPORT_OPERATOR_ROLES)
  @Throttle({ long: { limit: 30, ttl: 60_000 } })
  @ApiOperation({ summary: 'List incident reports (minimum fields, no text)' })
  @ApiOkResponse({ type: IncidentListResponseDto })
  @TransportValidationResponse()
  @ApiForbiddenResponse({ description: 'Transport operator role required' })
  @TransportUnavailableResponse()
  listIncidents(
    @Req() req: AuthenticatedRequest,
    @Query() query: IncidentListQueryDto,
  ) {
    return this.incidents.list(requireActorId(req.user?.sub), query);
  }

  @Post('incidents/:id/escalations')
  @Roles(...TRANSPORT_OPERATION_ROLES)
  @Throttle({ long: { limit: 10, ttl: 60_000 } })
  @ApiOperation({
    summary: 'Record a human escalation to the independent emergency authority',
    description:
      'Records who, to which authority class, when and why. The server makes no outbound call.',
  })
  @TransportIntentCreatedResponse(EscalationResponseDto)
  @TransportValidationResponse()
  @TransportNotFoundResponse('Incident')
  @TransportForbiddenResponse('actor_not_authorized')
  @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
  escalateIncident(
    @Req() req: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: EscalateIncidentDto,
  ) {
    return this.incidents.escalate(requireActorId(req.user?.sub), id, dto);
  }
}
