import { applyDecorators, Type } from '@nestjs/common';
import { ApiCreatedResponse, ApiOkResponse } from '@nestjs/swagger';
import {
  AlightingResponseDto,
  AssignStudentResponseDto,
  BoardingResponseDto,
  EndTripAssignmentResponseDto,
  HandoverResolutionResponseDto,
  TransportTripDto,
} from './dto/transport-trips.dto';
import {
  TransportConflictReason,
  TransportConflictResponse,
  TransportForbiddenRefusal,
  TransportForbiddenResponse,
  TransportRouteFullResponse,
  TransportUnavailableResponse,
} from './transport-conflict-response.swagger';

const created = (
  type: Type,
  forbidden: Array<TransportForbiddenRefusal | 'tenant_required'>,
  ...conflicts: TransportConflictReason[]
) =>
  applyDecorators(
    ApiCreatedResponse({ type }),
    TransportConflictResponse('intent', ...conflicts),
    ...(forbidden.length ? [TransportForbiddenResponse(...forbidden)] : []),
    TransportUnavailableResponse(),
  );

/** POST /transport/assignments: the trip path's refusals and the route path's draft-route refusal. */
export const TransportAssignStudentResponse = (): MethodDecorator =>
  applyDecorators(
    TransportRouteFullResponse(),
    created(
      AssignStudentResponseDto,
      ['consent_required', 'actor_not_authorized', 'tenant_required'],
      'capacity_exceeded',
      'vehicle_records_incomplete',
      'route_not_published',
      'concurrentWrite',
    ),
  );

/** POST /transport/trip-assignments/:id/end: refused while the learner is on board. */
export const TransportEndSeatResponse = (): MethodDecorator =>
  applyDecorators(
    ApiOkResponse({ type: EndTripAssignmentResponseDto }),
    TransportConflictResponse('custody_open'),
    TransportUnavailableResponse(),
  );

const TRIP_RESPONSES = {
  create: () => created(TransportTripDto, [], 'vehicleNotSchedulable'),
  update: () =>
    applyDecorators(
      ApiOkResponse({ type: TransportTripDto }),
      TransportConflictResponse('tripChanged', 'tripRoutePinned'),
      TransportUnavailableResponse(),
    ),
  board: () =>
    created(BoardingResponseDto, [], 'wrong_trip', 'stale_authority'),
  alight: () =>
    created(
      AlightingResponseDto,
      ['handover_unverified'],
      'wrong_trip',
      'not_boarded',
      'handover_uncertain_open',
      'stale_authority',
    ),
  resolve: () =>
    created(
      HandoverResolutionResponseDto,
      ['actor_not_authorized', 'handover_unverified'],
      'handover_not_open',
    ),
} as const;

/** The 2xx schema and every 409 each /transport/trips write can answer. */
export const TransportTripResponse = (
  write: keyof typeof TRIP_RESPONSES,
): MethodDecorator => TRIP_RESPONSES[write]();
