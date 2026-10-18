import { applyDecorators } from '@nestjs/common';
import {
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
} from '@nestjs/swagger';
import {
  TransportFuelLogResponseDto,
  TransportStatsResponseDto,
} from './dto/transport-money-response.dto';

export function TransportFuelListResponse(): MethodDecorator {
  return applyDecorators(
    ApiOperation({ summary: 'List fuel logs (most recent first)' }),
    ApiOkResponse({ type: TransportFuelLogResponseDto, isArray: true }),
  );
}

export function TransportFuelCreateResponse(): MethodDecorator {
  return applyDecorators(
    ApiOperation({ summary: 'Record a fuel log' }),
    ApiCreatedResponse({ type: TransportFuelLogResponseDto }),
  );
}

export function TransportStatsResponse(): MethodDecorator {
  return applyDecorators(
    ApiOperation({ summary: 'Get transport statistics' }),
    ApiOkResponse({ type: TransportStatsResponseDto }),
  );
}
