import { applyDecorators, Type } from '@nestjs/common';
import {
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
} from '@nestjs/swagger';
import {
  TransportByIdErrors,
  TransportValidationResponse,
} from './transport-client-error-response.swagger';
import {
  TransportConflictReason,
  TransportConflictResponse,
  TransportUnavailableResponse,
} from './transport-conflict-response.swagger';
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
    TransportConflictResponse('vehicleDuplicate'),
    TransportUnavailableResponse(),
  );
}

export function TransportVehicleDetailResponse(): MethodDecorator {
  return applyDecorators(
    ApiOperation({ summary: 'Get vehicle by ID' }),
    ApiOkResponse({ type: TransportVehicleWithRecordsResponseDto }),
    TransportByIdErrors('Vehicle'),
  );
}

export function TransportVehicleUpdateResponse(): MethodDecorator {
  return applyDecorators(
    ApiOperation({
      summary: 'Update a vehicle (and any evidence sent with it)',
    }),
    ApiOkResponse({ type: TransportVehicleWithRecordsResponseDto }),
    TransportConflictResponse('vehicleDuplicate'),
    TransportUnavailableResponse(),
  );
}

/** Query-DTO list read: the 200 page plus the 400 a failed query validation returns. */
export function TransportRouteListResponse(): MethodDecorator {
  return applyDecorators(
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
    TransportByIdErrors('Route'),
    TransportUnavailableResponse(),
  );
}

export function TransportRouteCreateResponse(): MethodDecorator {
  return applyDecorators(
    ApiOperation({ summary: 'Create a route' }),
    ApiCreatedResponse({ type: TransportRouteRowDto }),
    TransportValidationResponse(),
  );
}

export function TransportRouteUpdateResponse(): MethodDecorator {
  return applyDecorators(
    ApiOperation({ summary: 'Update a route' }),
    ApiOkResponse({ type: TransportRouteRowDto }),
    TransportByIdErrors('Route'),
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
