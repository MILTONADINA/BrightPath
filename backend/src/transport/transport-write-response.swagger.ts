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
} from './transport-conflict-response.swagger';

const created = (type: Type, ...conflicts: TransportConflictReason[]) =>
  applyDecorators(
    ApiCreatedResponse({ type }),
    TransportConflictResponse('intent', ...conflicts),
  );

/** POST /transport/assignments: the trip path's refusals and the route path's draft-route refusal. */
export const TransportAssignStudentResponse = (): MethodDecorator =>
  created(
    AssignStudentResponseDto,
    'capacity_exceeded',
    'vehicle_records_incomplete',
    'route_not_published',
    'concurrentWrite',
  );

/** POST /transport/trip-assignments/:id/end: refused while the learner is on board. */
export const TransportEndSeatResponse = (): MethodDecorator =>
  applyDecorators(
    ApiOkResponse({ type: EndTripAssignmentResponseDto }),
    TransportConflictResponse('custody_open'),
  );

const TRIP_RESPONSES = {
  create: () => created(TransportTripDto, 'vehicleNotSchedulable'),
  update: () =>
    applyDecorators(
      ApiOkResponse({ type: TransportTripDto }),
      TransportConflictResponse('tripChanged', 'tripRoutePinned'),
    ),
  board: () => created(BoardingResponseDto, 'wrong_trip', 'stale_authority'),
  alight: () =>
    created(
      AlightingResponseDto,
      'wrong_trip',
      'not_boarded',
      'handover_uncertain_open',
      'stale_authority',
    ),
  resolve: () => created(HandoverResolutionResponseDto, 'handover_not_open'),
} as const;

/** The 2xx schema and every 409 each /transport/trips write can answer. */
export const TransportTripResponse = (
  write: keyof typeof TRIP_RESPONSES,
): MethodDecorator => TRIP_RESPONSES[write]();
