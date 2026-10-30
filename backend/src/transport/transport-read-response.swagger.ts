import { applyDecorators, Type } from '@nestjs/common';
import {
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
} from '@nestjs/swagger';
import {
  TransportByIdErrors,
  TransportNotFoundResponse,
  TransportValidationResponse,
} from './transport-client-error-response.swagger';
import {
  TransportConflictReason,
  TransportConflictResponse,
  TransportUnavailableResponse,
} from './transport-conflict-response.swagger';
import { TransportVehicleListItemDto } from './dto/transport-fleet-response.dto';
import {
  TransportRouteDetailResponseDto,
  TransportRoutePageResponseDto,
  TransportRouteRowDto,
  TransportVehicleWithRecordsResponseDto,
} from './dto/transport-read-response.dto';

export function TransportVehicleCreateResponse(): MethodDecorator {
  return applyDecorators(
    ApiOperation({
      summary: 'Create a vehicle (with optional safety evidence)',
    }),
    ApiCreatedResponse({ type: TransportVehicleWithRecordsResponseDto }),
    TransportValidationResponse(),
    TransportNotFoundResponse('Organization'),
    TransportConflictResponse('vehicleIntent', 'vehicleDuplicate'),
    TransportUnavailableResponse(),
  );
}

/** Query-DTO list read: one page of vehicles plus the 400 a failed query validation returns. */
export function TransportVehicleListResponse(): MethodDecorator {
  return applyDecorators(
    ApiOperation({ summary: 'List vehicles (one page)' }),
    ApiOkResponse({
      description: 'One page of vehicles, ordered by registration',
      type: TransportVehicleListItemDto,
      isArray: true,
    }),
    TransportValidationResponse(),
  );
}

export function TransportVehicleDetailResponse(): MethodDecorator {
  return applyDecorators(
    ApiOperation({ summary: 'Get vehicle by ID' }),
    ApiOkResponse({ type: TransportVehicleListItemDto }),
    TransportByIdErrors('Vehicle'),
  );
}

export function TransportVehicleUpdateResponse(): MethodDecorator {
  return applyDecorators(
    ApiOperation({
      summary: 'Update a vehicle (and any evidence sent with it)',
    }),
    ApiOkResponse({ type: TransportVehicleWithRecordsResponseDto }),
    TransportConflictResponse('vehicleIntent', 'vehicleDuplicate'),
    TransportUnavailableResponse(),
  );
}

/** Query-DTO list read: the 200 page plus the 400 a failed query validation returns. */
export function TransportRouteListResponse(): MethodDecorator {
  return applyDecorators(
    ApiOperation({ summary: 'List routes (one page)' }),
    ApiOkResponse({ type: TransportRoutePageResponseDto }),
    TransportValidationResponse(),
  );
}

export function TransportRouteDetailResponse(): MethodDecorator {
  return applyDecorators(
    ApiOperation({
      summary: 'Get a route with its stops and publication state',
    }),
    ApiOkResponse({ type: TransportRouteDetailResponseDto }),
    TransportByIdErrors('Route', 'id'),
    TransportUnavailableResponse(),
  );
}

export function TransportRouteCreateResponse(): MethodDecorator {
  return applyDecorators(
    ApiOperation({ summary: 'Create a route' }),
    ApiCreatedResponse({ type: TransportRouteRowDto }),
    TransportValidationResponse(),
    TransportNotFoundResponse('Organization'),
    TransportConflictResponse('referenceChanged'),
  );
}

export function TransportRouteUpdateResponse(): MethodDecorator {
  return applyDecorators(
    ApiOperation({ summary: 'Update a route' }),
    ApiOkResponse({ type: TransportRouteRowDto }),
    TransportByIdErrors('Route', 'id'),
    TransportConflictResponse('referenceChanged'),
    TransportUnavailableResponse(),
  );
}

/** 409 TRANSPORT.INTENT.CONFLICT (the id was reused for another request), plus any other conflict. */
export function TransportIntentConflictResponse(
  ...others: TransportConflictReason[]
): MethodDecorator {
  return TransportConflictResponse('intent', ...others);
}

/** 201 with `type`, plus the intent-conflict 409 every intent-idempotent create can return. */
export function TransportIntentCreatedResponse(
  type: Type,
  ...others: TransportConflictReason[]
): MethodDecorator {
  return applyDecorators(
    ApiCreatedResponse({ type }),
    TransportIntentConflictResponse(...others),
    TransportUnavailableResponse(),
  );
}
