import { applyDecorators, Type } from '@nestjs/common';
import {
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
} from '@nestjs/swagger';
import {
  TransportConflictReason,
  TransportConflictResponse,
  TransportUnavailableResponse,
} from './transport-conflict-response.swagger';
import {
  TransportRouteDetailResponseDto,
  TransportRouteRowDto,
  TransportVehicleWithRecordsResponseDto,
} from './dto/transport-read-response.dto';

export function TransportVehicleCreateResponse(): MethodDecorator {
  return applyDecorators(
    ApiOperation({
      summary: 'Create a vehicle (with optional safety evidence)',
    }),
    ApiCreatedResponse({ type: TransportVehicleWithRecordsResponseDto }),
    TransportUnavailableResponse(),
  );
}

export function TransportVehicleUpdateResponse(): MethodDecorator {
  return applyDecorators(
    ApiOperation({
      summary: 'Update a vehicle (and any evidence sent with it)',
    }),
    ApiOkResponse({ type: TransportVehicleWithRecordsResponseDto }),
    TransportUnavailableResponse(),
  );
}

export function TransportRouteDetailResponse(): MethodDecorator {
  return applyDecorators(
    ApiOperation({
      summary: 'Get a route with its stops and publication state',
    }),
    ApiOkResponse({ type: TransportRouteDetailResponseDto }),
    TransportUnavailableResponse(),
  );
}

export function TransportRouteCreateResponse(): MethodDecorator {
  return applyDecorators(
    ApiOperation({ summary: 'Create a route' }),
    ApiCreatedResponse({ type: TransportRouteRowDto }),
  );
}

export function TransportRouteUpdateResponse(): MethodDecorator {
  return applyDecorators(
    ApiOperation({ summary: 'Update a route' }),
    ApiOkResponse({ type: TransportRouteRowDto }),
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
