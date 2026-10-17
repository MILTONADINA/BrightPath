import { applyDecorators } from '@nestjs/common';
import {
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
} from '@nestjs/swagger';
import {
  TransportRouteDetailResponseDto,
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
