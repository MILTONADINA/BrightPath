import { TransportErrorResponseDto } from './dto/transport-error-response.dto';
import { TransportTooManyRequestsResponse } from './transport-tenant-controller.swagger';
import { applyDecorators, HttpCode, Type } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiTags,
  ApiBadRequestResponse,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiResponse,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { AssignmentPageResponseDto } from './dto/transport.dto';
import { TransportAssignmentRowDto } from './dto/transport-delete-response.dto';
import { TransportRouteStopRowDto } from './dto/transport-read-response.dto';
import { TransportDriverVehicleAssignmentRowDto } from './dto/transport-fleet-response.dto';
import {
  AlightingResponseDto,
  AssignStudentResponseDto,
  BoardingResponseDto,
  EndTripAssignmentResponseDto,
  HandoverResolutionResponseDto,
  TransportTripDto,
} from './dto/transport-trips.dto';
import {
  TransportByIdErrors,
  TransportNotFoundResponse,
  TransportValidationResponse,
} from './transport-client-error-response.swagger';
import {
  TRANSPORT_TENANT_REQUIRED,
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
    TransportNotFoundResponse('Student, trip or route'),
    created(
      AssignStudentResponseDto,
      ['consent_required', 'actor_not_authorized', 'tenant_required'],
      'capacity_exceeded',
      'vehicle_records_incomplete',
      'route_not_published',
      'concurrentWrite',
    ),
  );

/** GET /transport/assignments: a page of route assignments; a malformed filter is a 400. */
export const TransportAssignmentListResponse = (): MethodDecorator =>
  applyDecorators(
    ApiOkResponse({ type: AssignmentPageResponseDto }),
    TransportValidationResponse(),
  );

/** The driver-vehicle assignment routes: a body or id that fails validation, a driver, vehicle or assignment outside the caller's scope, and a caller with no tenant. */
export const TransportDriverAssignmentResponse = (
  status: number,
  description: string,
): MethodDecorator =>
  applyDecorators(
    HttpCode(status),
    ApiResponse({
      status,
      description,
      type: TransportDriverVehicleAssignmentRowDto,
    }),
    TransportByIdErrors('Driver, vehicle or assignment'),
    TransportForbiddenResponse('tenant_required'),
  );

/** POST add / PATCH update of a route stop: the stop row, or the 400/404 for the route or stop. */
export const RouteStopResponse = (
  status: 200 | 201,
  entity: 'Route' | 'Route stop',
): MethodDecorator =>
  applyDecorators(
    ApiResponse({ status, type: TransportRouteStopRowDto }),
    TransportByIdErrors(entity),
    TransportConflictResponse('stopOrderTaken'),
  );

/** DELETE /transport/assignments/:id */
export const TransportRemoveAssignmentResponse = (): MethodDecorator =>
  applyDecorators(
    ApiOkResponse({
      description: 'Student removed from route',
      type: TransportAssignmentRowDto,
    }),
    TransportByIdErrors('Assignment'),
  );

/** POST /transport/trip-assignments/:id/end: refused while the learner is on board. */
export const TransportEndSeatResponse = (): MethodDecorator =>
  applyDecorators(
    HttpCode(200),
    ApiOkResponse({ type: EndTripAssignmentResponseDto }),
    TransportValidationResponse(),
    TransportNotFoundResponse('Assignment'),
    TransportConflictResponse('custody_open'),
    TransportForbiddenResponse('tenant_required'),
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
      'releaseRecipient',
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

/** Shared trip failures from DTO/UUID validation, RolesGuard and scoped reads. */
export const TransportTripsErrors = () =>
  applyDecorators(
    TransportTooManyRequestsResponse(),
    ApiTags('Transport'),
    ApiBearerAuth('supabase-jwt'),
    ApiUnauthorizedResponse({
      type: TransportErrorResponseDto,
      description:
        'Missing, expired or invalid bearer token; Authenticated actor required',
    }),
    ApiBadRequestResponse({
      type: TransportErrorResponseDto,
      description:
        'Request validation failed or a referenced transport resource is invalid',
    }),
    ApiForbiddenResponse({
      type: TransportErrorResponseDto,
      description: `Transport role or school access required; ${TRANSPORT_TENANT_REQUIRED}`,
    }),
    ApiNotFoundResponse({
      type: TransportErrorResponseDto,
      description:
        'Trip, learner, vehicle or custody event not found in the authorized scope',
    }),
  );

export const TransportManifestLimitResponse = () =>
  ApiResponse({
    status: 413,
    type: TransportErrorResponseDto,
    description:
      'The complete trip manifest exceeds the supported size; no partial roster is returned',
  });
