import { applyDecorators, Type } from '@nestjs/common';
import {
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
} from '@nestjs/swagger';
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
  );
}

export function TransportVehicleUpdateResponse(): MethodDecorator {
  return applyDecorators(
    ApiOperation({
      summary: 'Update a vehicle (and any evidence sent with it)',
    }),
    ApiOkResponse({ type: TransportVehicleWithRecordsResponseDto }),
  );
}

export function TransportRouteDetailResponse(): MethodDecorator {
  return applyDecorators(
    ApiOperation({
      summary: 'Get a route with its stops and publication state',
    }),
    ApiOkResponse({ type: TransportRouteDetailResponseDto }),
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
  );
}

const INTENT_CONFLICT_DESCRIPTION =
  'TRANSPORT.INTENT.CONFLICT: this request id was already used for a different request';

/** 409 TRANSPORT.INTENT.CONFLICT: the intent/event id was reused for a different request. */
export function TransportIntentConflictResponse(): MethodDecorator {
  return ApiConflictResponse({ description: INTENT_CONFLICT_DESCRIPTION });
}

/** 201 with `type`, plus the intent-conflict 409 every intent-idempotent create can return. */
export function TransportIntentCreatedResponse(type: Type): MethodDecorator {
  return applyDecorators(
    ApiCreatedResponse({ type }),
    ApiConflictResponse({ description: INTENT_CONFLICT_DESCRIPTION }),
  );
}
